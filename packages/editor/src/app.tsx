// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import './app.css';

import { AppShell, Group, Image, ScrollArea, Stack, Title } from '@mantine/core';
import { useHotkeys } from '@mantine/hooks';
import {
  controlPointId,
  type ControlPointId,
  type GeoPoint,
  type Route,
  type RoutePointRef,
  touchesEditedSegment,
  type WaypointDetails,
  waypointDetails,
} from '@roadbook-maker/core';
import type { LngLatBoundsLike } from 'maplibre-gl';
import { useMemo, useState } from 'react';

import { APP_NAME } from './app-info';
import { useRouteStore } from './state/route-store-context';
import { DEFAULT_BASE_MAP } from './ui/map/base-maps';
import { MapView } from './ui/map/map-view';
import { useMapColorScheme } from './ui/map/use-map-color-scheme';
import { OpenRoadbookAlert } from './ui/roadbook-file/open-roadbook-alert';
import {
  type OpenRoadbookError,
  RoadbookFileActions,
} from './ui/roadbook-file/roadbook-file-actions';
import { ConfirmMovePointModal } from './ui/route/confirm-move-point-modal';
import {
  ConfirmRemovePointModal,
  type PointRemovalLosses,
} from './ui/route/confirm-remove-point-modal';
import { DroppedWaypointsAlert } from './ui/route/dropped-waypoints-alert';
import { RouteFailures } from './ui/route/route-failures';
import {
  calculatedMapPoints,
  controlPointMarkers,
  routeMapBounds,
  segmentLines,
} from './ui/route/route-map-presenter';
import { useSegmentRouting } from './ui/route/use-segment-routing';
import { routePointMapId, type Selection, selectedRoutePoint } from './ui/selection';
import { SidePanel } from './ui/side-panel/side-panel';
import { WaypointList } from './ui/side-panel/waypoint-list';
import { SettingsButton } from './ui/settings/settings-button';
import wordmarkUrl from './ui/wordmark.svg';

/**
 * The area shown when the editor opens: mainland Spain and the Balearic Islands,
 * where the app is mostly used (AGENTS.md §1.1).
 */
const INITIAL_BOUNDS: LngLatBoundsLike = [
  [-9.5, 35.9],
  [4.4, 43.9],
];

/**
 * The height of the title bar: pixels at the browser's default font size. Mantine
 * converts it to rem (56 is 3.5rem), so the bar grows with the user's font size.
 */
const HEADER_HEIGHT = 56;

/** Nothing lost: the starting value of what the remove dialog names. */
const NO_LOSSES: PointRemovalLosses = { waypoint: false, edits: false };

/** The height of the wordmark in the title bar, in pixels as above: the bar's, less a margin. */
const WORDMARK_HEIGHT = 44;

/** The width of the side panel, in pixels at the browser's default font size, as above. */
const SIDE_PANEL_WIDTH = 360;

/**
 * The root component of the editor: a title bar, with the buttons to open and save the
 * roadbook and the settings button, a side panel on the left, and the map, which fills the
 * rest of the window. Opening a file clears the selection and moves the map to its route; a
 * file that cannot be opened is explained at the top of the side panel.
 *
 * The first and last control points are always waypoints (automatic ones, which move to
 * the new end when a point is added or removed).
 *
 * A click on the map adds a control point at the end of the route, drawn as a marker, and
 * clears the selection; dragging a marker moves its point (after asking, if a segment next to
 * it has changes made by hand, which routing it again discards), and dragging a calculated point
 * moves it, keeping its segment's line otherwise. Clicking a marker selects its
 * point, or clears the selection if it was selected; clicking a calculated point of the
 * route does the same for it. Double-clicking either makes it a waypoint, or a plain point
 * again, and selects it. Double-clicking a routed line elsewhere inserts a point there, or
 * takes the point already there, and selects it. Picking a waypoint in the side panel's
 * list selects its point too. Escape clears the selection too. The side panel shows the
 * selected point; Delete (or Backspace) removes it, after asking if it is a waypoint the user
 * made or accepted, or if the route next to it has changes made by hand.
 */
export function App() {
  // The route and its actions come from the route store (src/state/route-store.ts). App
  // keeps only the UI state: the selection and the point waiting for confirmation.
  // Routing a segment keeps the same `controlPoints` array, so the markers are not drawn
  // again for it.
  const route = useRouteStore((state) => state.route);
  const { controlPoints } = route;
  const droppedCount = useRouteStore((state) => state.droppedCount);
  const addControlPoint = useRouteStore((state) => state.addControlPoint);
  const moveControlPoint = useRouteStore((state) => state.moveControlPoint);
  const moveRoutePoint = useRouteStore((state) => state.moveRoutePoint);
  const deleteRoutePoint = useRouteStore((state) => state.deleteRoutePoint);
  const removeControlPoint = useRouteStore((state) => state.removeControlPoint);
  const setWaypoint = useRouteStore((state) => state.setWaypoint);
  const insertRoutePoint = useRouteStore((state) => state.insertRoutePoint);
  const removeWaypoint = useRouteStore((state) => state.removeWaypoint);
  const toggleWaypoint = useRouteStore((state) => state.toggleWaypoint);
  const markWaypointReviewed = useRouteStore((state) => state.markWaypointReviewed);
  const acceptWaypoint = useRouteStore((state) => state.acceptWaypoint);
  const applyRouting = useRouteStore((state) => state.applyRouting);
  const clearDroppedCount = useRouteStore((state) => state.clearDroppedCount);
  const [selection, setSelection] = useState<Selection>(null);
  // Light or dark, from the map theme setting.
  const mapColorScheme = useMapColorScheme();
  // The point waiting for the user to confirm its removal, if any.
  const [pointToConfirm, setPointToConfirm] = useState<RoutePointRef | null>(null);
  // The control point move waiting for the user to confirm it, if any.
  const [moveToConfirm, setMoveToConfirm] = useState<{
    readonly id: ControlPointId;
    readonly position: GeoPoint;
  } | null>(null);
  // What removing it would lose, for the dialog. It is kept after the answer, so the dialog
  // does not change its text while it closes.
  const [removalLosses, setRemovalLosses] = useState<PointRemovalLosses>(NO_LOSSES);
  // Why the last file could not be opened, until the user closes the alert or opens one.
  const [openError, setOpenError] = useState<OpenRoadbookError | null>(null);
  // The area the map moves to: the route of the last file opened, a new object each time.
  const [focusBounds, setFocusBounds] = useState<LngLatBoundsLike | undefined>(undefined);
  // Routes the segments that need it, and gives each its line. The segments that failed
  // are shown at the top of the side panel.
  const routingFailures = useSegmentRouting(route, applyRouting);
  // What the map draws, from the route's presenter. useMemo keeps the same lists until
  // their part of the route changes, so the map does not draw them again on every render.
  const markers = useMemo(() => controlPointMarkers(controlPoints), [controlPoints]);
  const lines = useMemo(
    () => segmentLines(controlPoints, route.segments),
    [controlPoints, route.segments],
  );
  const calculatedPoints = useMemo(() => calculatedMapPoints(route.segments), [route.segments]);
  const waypoints = useMemo(() => waypointDetails(route), [route]);
  // The selected calculated point is drawn as selected only while it is still in the route.
  const selectedPointId =
    selection?.kind === 'routePoint' && selectedRoutePoint(route, selection) !== undefined
      ? routePointMapId(selection.segment, selection.index)
      : undefined;

  function removeSelected() {
    if (selection?.kind === 'controlPoint') handleRemoveControlPoint(selection.id);
    if (selection?.kind === 'routePoint' && selectedRoutePoint(route, selection) !== undefined) {
      handleRemoveRoutePoint(selection.segment, selection.index);
    }
  }

  // Mantine's hook listens to the keyboard on the whole page, except in text fields.
  // Backspace too, because Mac keyboards label it "delete".
  useHotkeys([
    [
      'Escape',
      () => {
        setSelection(null);
      },
    ],
    ['Delete', removeSelected],
    ['Backspace', removeSelected],
  ]);

  function handleMapClick(position: GeoPoint) {
    addControlPoint(position);
    setSelection(null);
  }

  function handleMarkerClick(id: string) {
    // The markers are the control points, so their ids are control point ids.
    const pointId = controlPointId(id);
    setSelection((current) =>
      current?.kind === 'controlPoint' && current.id === pointId
        ? null
        : { kind: 'controlPoint', id: pointId },
    );
  }

  function handlePointClick(id: string) {
    const point = calculatedPoints.find((candidate) => candidate.id === id);
    if (point === undefined) return;
    const { segment, index, position } = point;
    setSelection((current) =>
      current?.kind === 'routePoint' && current.segment === segment && current.index === index
        ? null
        : { kind: 'routePoint', segment, index, position },
    );
  }

  // A double-click toggles the waypoint and leaves the point selected. Its two clicks have
  // just selected the point and cleared the selection again.
  function handleMarkerDoubleClick(id: string) {
    // The markers are the control points, so their ids are control point ids.
    const pointId = controlPointId(id);
    toggleWaypoint({ kind: 'controlPoint', id: pointId });
    setSelection({ kind: 'controlPoint', id: pointId });
  }

  function handlePointDoubleClick(id: string) {
    const point = calculatedPoints.find((candidate) => candidate.id === id);
    if (point === undefined) return;
    const { segment, index, position } = point;
    toggleWaypoint({ kind: 'calculated', segment, index });
    setSelection({ kind: 'routePoint', segment, index, position });
  }

  // A double-click on a line, away from its points, inserts a point there and selects it, so
  // it can be dragged, or double-clicked to make it a waypoint. Near a point, it selects that
  // point instead.
  function handleLineDoubleClick(id: string, position: GeoPoint) {
    const line = lines.find((candidate) => candidate.id === id);
    if (line === undefined) return;
    const placed = insertRoutePoint(line.segment, position);
    if (placed === undefined) return;
    const { at } = placed;
    setSelection(
      at.kind === 'controlPoint'
        ? { kind: 'controlPoint', id: at.id }
        : { kind: 'routePoint', segment: at.segment, index: at.index, position: placed.position },
    );
  }

  // Picking a waypoint in the list selects its point, as a click on the map does.
  function handleWaypointSelect({ at, position }: WaypointDetails) {
    setSelection(
      at.kind === 'controlPoint'
        ? { kind: 'controlPoint', id: at.id }
        : { kind: 'routePoint', segment: at.segment, index: at.index, position },
    );
  }

  /**
   * Removes a control point, after asking if it is a waypoint the user made, which goes
   * with it, or if a segment next to it has changes made by hand, which are discarded. An
   * automatic waypoint (at an end) goes without asking: the route made it.
   */
  function handleRemoveControlPoint(id: ControlPointId) {
    const point = controlPoints.find((candidate) => candidate.id === id);
    removeOrAsk(
      { kind: 'controlPoint', id },
      {
        waypoint: point?.waypoint !== undefined && !point.waypoint.automatic,
        edits: touchesEditedSegment(route, id),
      },
    );
  }

  /**
   * Removes a calculated point, after asking if it is a waypoint, which goes with it. A
   * proposed waypoint goes without asking: the user never accepted it.
   */
  function handleRemoveRoutePoint(segment: number, index: number) {
    const waypoint = route.segments[segment]?.geometry?.[index]?.waypoint;
    removeOrAsk(
      { kind: 'calculated', segment, index },
      { waypoint: waypoint !== undefined && waypoint.status !== 'proposed', edits: false },
    );
  }

  /** Removes the point now if it loses nothing the user made, or asks first. */
  function removeOrAsk(at: RoutePointRef, losses: PointRemovalLosses) {
    if (!losses.waypoint && !losses.edits) {
      removeNow(at);
      return;
    }
    setRemovalLosses(losses);
    setPointToConfirm(at);
  }

  function removeNow(at: RoutePointRef) {
    if (at.kind === 'controlPoint') removeControlPoint(at.id);
    else deleteRoutePoint(at.segment, at.index);
    setSelection(null);
  }

  // The selection was about the route that was replaced. The map moves to the new route,
  // unless it has no points.
  function handleRoadbookOpened(opened: Route) {
    setSelection(null);
    setOpenError(null);
    const bounds = routeMapBounds(opened);
    if (bounds !== undefined) setFocusBounds(bounds);
  }

  // A dropped marker moves its control point, after asking if that discards changes made by
  // hand to a segment next to it. Until then the marker stays where it was.
  function handleMarkerDragEnd(id: string, position: GeoPoint) {
    // The markers are the control points, so their ids are control point ids.
    const pointId = controlPointId(id);
    if (touchesEditedSegment(route, pointId)) setMoveToConfirm({ id: pointId, position });
    else moveControlPoint(pointId, position);
  }

  // A dropped calculated point moves, and its segment stays routed. If it was selected, it
  // stays selected: the selection follows it to its new position.
  function handlePointDragEnd(id: string, position: GeoPoint) {
    const point = calculatedPoints.find((candidate) => candidate.id === id);
    if (point === undefined) return;
    const { segment, index } = point;
    moveRoutePoint(segment, index, position);
    setSelection((current) =>
      current?.kind === 'routePoint' && current.segment === segment && current.index === index
        ? { ...current, position }
        : current,
    );
  }

  return (
    // AppShell lays out the page: a fixed header, a panel on the left (the navbar), and a
    // main area for the map. Breakpoint 0: the panel stays beside the map on every screen.
    <AppShell
      header={{ height: HEADER_HEIGHT }}
      navbar={{ width: SIDE_PANEL_WIDTH, breakpoint: 0 }}
    >
      <AppShell.Header>
        {/* The wordmark on the left, the file and settings buttons on the right. */}
        <Group h="100%" px="md" justify="space-between">
          {/* The wordmark is the app name: its alt text gives the heading its name. */}
          <Title order={1}>
            <Image src={wordmarkUrl} alt={APP_NAME} h={WORDMARK_HEIGHT} w="auto" />
          </Title>
          <Group gap="xs">
            <RoadbookFileActions onOpened={handleRoadbookOpened} onOpenFailed={setOpenError} />
            <SettingsButton />
          </Group>
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="md">
        {/* The selection on top, as tall as its content up to half the panel, scrolling
            on its own past that. The waypoint list takes the rest and scrolls on its own,
            so a long list never pushes the selection out of view. */}
        <AppShell.Section component={ScrollArea.Autosize} mah="50%">
          <Stack>
            <OpenRoadbookAlert
              error={openError}
              onClose={() => {
                setOpenError(null);
              }}
            />
            <DroppedWaypointsAlert count={droppedCount} onClose={clearDroppedCount} />
            <RouteFailures controlPoints={controlPoints} failures={routingFailures} />
            <SidePanel
              route={route}
              selection={selection}
              onRemoveControlPoint={handleRemoveControlPoint}
              onRemoveRoutePoint={handleRemoveRoutePoint}
              onClearSelection={() => {
                setSelection(null);
              }}
              onSetWaypoint={setWaypoint}
              onRemoveWaypoint={removeWaypoint}
              onMarkReviewed={markWaypointReviewed}
              onAcceptWaypoint={acceptWaypoint}
            />
          </Stack>
        </AppShell.Section>
        <AppShell.Section grow component={ScrollArea} mt="md">
          <WaypointList
            waypoints={waypoints}
            selection={selection}
            onSelect={handleWaypointSelect}
          />
        </AppShell.Section>
      </AppShell.Navbar>
      {/* The main area is the whole window height, and AppShell pads it below the
          header and beside the panel, so the map fills exactly the space left. */}
      <AppShell.Main h="100dvh">
        <MapView
          baseMap={DEFAULT_BASE_MAP}
          colorScheme={mapColorScheme}
          initialBounds={INITIAL_BOUNDS}
          focusBounds={focusBounds}
          markers={markers}
          lines={lines}
          points={calculatedPoints}
          selectedMarkerId={selection?.kind === 'controlPoint' ? selection.id : undefined}
          selectedPointId={selectedPointId}
          onMapClick={handleMapClick}
          onMarkerDragEnd={handleMarkerDragEnd}
          onMarkerClick={handleMarkerClick}
          onPointClick={handlePointClick}
          onMarkerDoubleClick={handleMarkerDoubleClick}
          onPointDoubleClick={handlePointDoubleClick}
          onLineDoubleClick={handleLineDoubleClick}
          onPointDragEnd={handlePointDragEnd}
        />
      </AppShell.Main>
      <ConfirmRemovePointModal
        opened={pointToConfirm !== null}
        losses={removalLosses}
        onConfirm={() => {
          if (pointToConfirm !== null) removeNow(pointToConfirm);
          setPointToConfirm(null);
        }}
        onCancel={() => {
          setPointToConfirm(null);
        }}
      />
      <ConfirmMovePointModal
        opened={moveToConfirm !== null}
        onConfirm={() => {
          if (moveToConfirm !== null) moveControlPoint(moveToConfirm.id, moveToConfirm.position);
          setMoveToConfirm(null);
        }}
        onCancel={() => {
          setMoveToConfirm(null);
        }}
      />
    </AppShell>
  );
}
