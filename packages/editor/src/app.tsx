// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import './app.css';

import { AppShell, Box, ScrollArea, Stack } from '@mantine/core';
import { useHotkeys } from '@mantine/hooks';
import {
  removeRoad,
  type Route,
  tulipOf,
  type WaypointDetails,
  waypointDetails,
} from '@roadbook-maker/core';
import type { LngLatBoundsLike } from 'maplibre-gl';
import { useMemo, useState } from 'react';

import { useRouteStore } from './state/route-store-context';
import { useSettingsStore } from './state/settings-store-context';
import { AppHeader } from './ui/app-header';
import type { MapFocusPoint } from './ui/map/map-types';
import { OpenRoadbookAlert } from './ui/roadbook-file/open-roadbook-alert';
import type { OpenRoadbookError } from './ui/roadbook-file/roadbook-file-actions';
import { ConfirmRemovePointModal } from './ui/route/confirm-remove-point-modal';
import { DroppedWaypointsAlert } from './ui/route/dropped-waypoints-alert';
import { RouteFailures } from './ui/route/route-failures';
import { RouteMap } from './ui/route/route-map';
import { routeMapBounds } from './ui/route/route-map-presenter';
import { usePointRemoval } from './ui/route/use-point-removal';
import { useSegmentRouting } from './ui/route/use-segment-routing';
import { Roadbook } from './ui/side-panel/roadbook';
import { SidePanel } from './ui/side-panel/side-panel';
import { TulipControls } from './ui/side-panel/tulip-controls';
import { useSelectedRoad } from './ui/side-panel/use-selected-road';
import { isSelected } from './ui/selection';
import { useRouteSelection } from './ui/use-route-selection';

/**
 * The height of the title bar: pixels at the browser's default font size. Mantine
 * converts it to rem (48 is 3rem), so the bar grows with the user's font size.
 */
const HEADER_HEIGHT = 48;

/**
 * The width of the side panel, in pixels at the browser's default font size, as above: wide
 * enough for the roadbook's rows, with their distances, tulip and notes.
 */
const SIDE_PANEL_WIDTH = 480;

/** The padding of the side panel on each side, in pixels: Mantine's `md` spacing. */
const SIDE_PANEL_PADDING = 16;

/** The border on the right of the side panel, in pixels, inside its width. */
const SIDE_PANEL_BORDER = 1;

/** The width of the roadbook, in pixels: what the side panel leaves inside its padding. */
const ROADBOOK_WIDTH = SIDE_PANEL_WIDTH - 2 * SIDE_PANEL_PADDING - SIDE_PANEL_BORDER;

/**
 * The zoom a double-clicked waypoint is shown at, at least: street level, where junctions
 * and roundabouts are clear enough to draw its tulip.
 */
const WAYPOINT_ZOOM = 18;

/**
 * Where the map moves to show a waypoint: centred on it, and turned so its way in comes from
 * the bottom (the way out at the first waypoint, which has none), at `minZoom` at least.
 */
function waypointFocus(
  { position, inBearing, outBearing }: WaypointDetails,
  minZoom?: number,
): MapFocusPoint {
  return { position, bearing: inBearing ?? outBearing, minZoom };
}

/**
 * The root component of the editor: a title bar, with the buttons to open and save the
 * roadbook and the settings button, a side panel on the left, and the map, which fills the
 * rest of the window. Opening a file clears the selection and moves the map to its route; a
 * file that cannot be opened is explained in an alert over the map.
 *
 * The first and last control points are always waypoints (automatic ones, which move to
 * the new end when a point is added or removed).
 *
 * What the user does on the map is in {@link RouteMap}. Picking a waypoint in the side
 * panel's roadbook selects its point too, and shows it on the map, turned so its way in comes
 * from the bottom; double-clicking it also zooms in. Escape clears the selection too. The side panel shows the
 * selected point; Delete (or Backspace) removes it, after asking if it is a waypoint the user
 * made or accepted, or if the route next to it has changes made by hand.
 */
export function App() {
  // The roadbook highlights the waypoints no farther from the previous one than this setting.
  const shortDistance = useSettingsStore((state) => state.settings.shortDistance);
  // The route and its actions come from the route store (src/state/route-store.ts). App
  // keeps only the UI state that its parts share: the selection, and the opened file's.
  const route = useRouteStore((state) => state.route);
  const { controlPoints } = route;
  const droppedCount = useRouteStore((state) => state.droppedCount);
  const setWaypoint = useRouteStore((state) => state.setWaypoint);
  const removeWaypoint = useRouteStore((state) => state.removeWaypoint);
  const markWaypointReviewed = useRouteStore((state) => state.markWaypointReviewed);
  const acceptWaypoint = useRouteStore((state) => state.acceptWaypoint);
  const setWaypointTulip = useRouteStore((state) => state.setWaypointTulip);
  const applyRouting = useRouteStore((state) => state.applyRouting);
  const clearDroppedCount = useRouteStore((state) => state.clearDroppedCount);
  const routeSelection = useRouteSelection(route);
  const { selection, selectedAt, select, clearSelection } = routeSelection;
  // The road selected in the selected waypoint's tulip, for the roadbook and its controls.
  const { selectedRoad, selectRoad } = useSelectedRoad(selection);

  // Removing a point asks first when the user would lose work; the selection goes with it.
  const { removeOrAsk, dialog: removalDialog } = usePointRemoval(clearSelection);
  // Why the last file could not be opened, until the user closes the alert or opens one.
  const [openError, setOpenError] = useState<OpenRoadbookError | null>(null);
  // The area the map moves to: the route of the last file opened, a new object each time.
  const [focusBounds, setFocusBounds] = useState<LngLatBoundsLike | undefined>(undefined);
  // The point the map moves to: the last waypoint picked in the roadbook, a new object each time.
  const [focusPoint, setFocusPoint] = useState<MapFocusPoint | undefined>(undefined);
  // Routes the segments that need it, and gives each its line. The segments that failed
  // are shown in alerts over the map.
  const routingFailures = useSegmentRouting(route, applyRouting);
  const waypoints = useMemo(() => waypointDetails(route), [route]);
  // The selected waypoint, while its tulip can be edited: its turn is known.
  const editedWaypoint = waypoints.find(
    (entry) => isSelected(selection, entry.at, entry.position) && entry.turn !== undefined,
  );

  // Removes the selected road from the edited tulip; then no road is selected.
  function removeSelectedRoad() {
    if (editedWaypoint?.turn === undefined || selectedRoad?.kind !== 'road') return;
    const tulip = tulipOf(editedWaypoint.waypoint, editedWaypoint.turn);
    setWaypointTulip(editedWaypoint.waypoint.id, removeRoad(tulip, selectedRoad.index));
    selectRoad(null);
  }

  function removeSelected() {
    if (selectedAt === undefined) return;
    removeOrAsk(selectedAt);
  }

  // Mantine's hook listens to the keyboard on the whole page, except in text fields.
  // Backspace too, because Mac keyboards label it "delete".
  useHotkeys([
    ['Escape', clearSelection],
    ['Delete', removeSelected],
    ['Backspace', removeSelected],
  ]);

  // Picking a waypoint in the roadbook selects its point, as a click on the map does, and shows
  // it on the map.
  function handleWaypointSelect(waypoint: WaypointDetails) {
    select({ at: waypoint.at, position: waypoint.position });
    setFocusPoint(waypointFocus(waypoint));
  }

  // A double-click in the roadbook, after the two clicks that selected it: closer, to see how
  // to draw its tulip.
  function handleWaypointZoomIn(waypoint: WaypointDetails) {
    setFocusPoint(waypointFocus(waypoint, WAYPOINT_ZOOM));
  }

  // The selection was about the route that was replaced. The map moves to the new route,
  // unless it has no points.
  function handleRoadbookOpened(opened: Route) {
    clearSelection();
    setOpenError(null);
    const bounds = routeMapBounds(opened);
    if (bounds !== undefined) setFocusBounds(bounds);
  }

  return (
    // AppShell lays out the page: a fixed header, a panel on the left (the navbar), and a
    // main area for the map. Breakpoint 0: the panel stays beside the map on every screen.
    <AppShell
      header={{ height: HEADER_HEIGHT }}
      navbar={{ width: SIDE_PANEL_WIDTH, breakpoint: 0 }}
    >
      <AppShell.Header>
        <AppHeader onOpened={handleRoadbookOpened} onOpenFailed={setOpenError} />
      </AppShell.Header>
      <AppShell.Navbar p="md">
        {/* The toolbar of the selected point on top, always the same height, so the
            roadbook below never moves. The roadbook takes the rest and scrolls on its
            own. */}
        <AppShell.Section>
          <SidePanel
            route={route}
            selection={selection}
            onRemovePoint={removeOrAsk}
            onClearSelection={clearSelection}
            onSetWaypoint={setWaypoint}
            onRemoveWaypoint={removeWaypoint}
            onMarkReviewed={markWaypointReviewed}
            onAcceptWaypoint={acceptWaypoint}
          />
        </AppShell.Section>
        <AppShell.Section grow component={ScrollArea} mt="md">
          <Roadbook
            waypoints={waypoints}
            selection={selection}
            width={ROADBOOK_WIDTH}
            shortDistance={shortDistance}
            onSelect={handleWaypointSelect}
            onZoomIn={handleWaypointZoomIn}
            selectedRoad={selectedRoad}
            onSelectRoad={selectRoad}
            onTulipChange={(waypoint, tulip) => {
              setWaypointTulip(waypoint.waypoint.id, tulip);
            }}
          />
        </AppShell.Section>
        {/* The controls of the selected waypoint's tulip, under the roadbook, always
            visible while the roadbook scrolls. */}
        <AppShell.Section mt="md">
          <TulipControls
            tulipEditable={editedWaypoint !== undefined}
            selectedRoad={selectedRoad}
            onRemoveRoad={removeSelectedRoad}
          />
        </AppShell.Section>
      </AppShell.Navbar>
      {/* The main area is the whole window height, and AppShell pads it below the
          header and beside the panel, so the map fills exactly the space left. */}
      <AppShell.Main h="100dvh">
        <Box pos="relative" h="100%">
          <RouteMap selection={routeSelection} focusBounds={focusBounds} focusPoint={focusPoint} />
          {/* The alerts float over the map, so they never move the side panel. Top left:
              the zoom buttons are on the right. See .map-alerts in app.css. */}
          <Stack className="map-alerts" gap="xs">
            <OpenRoadbookAlert
              error={openError}
              onClose={() => {
                setOpenError(null);
              }}
            />
            <DroppedWaypointsAlert count={droppedCount} onClose={clearDroppedCount} />
            <RouteFailures controlPoints={controlPoints} failures={routingFailures} />
          </Stack>
        </Box>
      </AppShell.Main>
      <ConfirmRemovePointModal {...removalDialog} />
    </AppShell>
  );
}
