// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import './app.css';

import { AppShell, Group, ScrollArea, Stack, Title } from '@mantine/core';
import { useHotkeys } from '@mantine/hooks';
import {
  addControlPoint,
  type ControlPoint,
  createWaypoint,
  EMPTY_ROUTE,
  ensureEndWaypoints,
  controlPointId,
  droppedWaypoints,
  type ControlPointId,
  type GeoPoint,
  moveControlPoint,
  removeControlPoint,
  markWaypointReviewed,
  removeWaypoint,
  type Route,
  type RoutePointRef,
  type Waypoint,
  type WaypointId,
  type SegmentEnds,
  setSegmentGeometry,
  setWaypoint,
  waypointId,
} from '@roadbook-maker/core';
import type { LngLatBoundsLike } from 'maplibre-gl';
import { useMemo, useState } from 'react';

import { APP_NAME } from './app-info';
import { DEFAULT_BASE_MAP } from './ui/map/base-maps';
import { type MapLine, type MapMarker, type MapPoint, MapView } from './ui/map/map-view';
import { ConfirmRemoveWaypointModal } from './ui/route/confirm-remove-waypoint-modal';
import { DroppedWaypointsAlert } from './ui/route/dropped-waypoints-alert';
import { RouteFailures } from './ui/route/route-failures';
import { useSegmentRouting } from './ui/route/use-segment-routing';
import { routePointMapId, type Selection, selectedRoutePoint } from './ui/selection';
import { SidePanel } from './ui/side-panel/side-panel';
import { SettingsButton } from './ui/settings/settings-button';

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

/** The width of the side panel, in pixels at the browser's default font size, as above. */
const SIDE_PANEL_WIDTH = 360;

/**
 * `route` with its first and last control points as waypoints (see `ensureEndWaypoints`),
 * with new ids from `crypto.randomUUID()`. Called after every change to the control points.
 */
function withEndWaypoints(route: Route): Route {
  return ensureEndWaypoints(route, () => waypointId(crypto.randomUUID()));
}

/** Whether the control point `id` is the first or the last of `route`. */
function isEnd(route: Route, id: ControlPointId): boolean {
  const { controlPoints } = route;
  return controlPoints[0]?.id === id || controlPoints.at(-1)?.id === id;
}

/** The waypoint on the point `at` of `route`, if it is one. */
function waypointAt(route: Route, at: RoutePointRef): Waypoint | undefined {
  if (at.kind === 'controlPoint') {
    return route.controlPoints.find((point) => point.id === at.id)?.waypoint;
  }
  return route.segments[at.segment]?.geometry?.[at.index]?.waypoint;
}

/** A calculated point drawn on the map, with where it is in the route. */
interface CalculatedMapPoint extends MapPoint {
  readonly segment: number;
  readonly index: number;
}

/**
 * The root component of the editor: a title bar, with the settings button, a side panel on
 * the left, and the map, which fills the rest of the window.
 *
 * The first and last control points are always waypoints (automatic ones, which move to
 * the new end when a point is added or removed).
 *
 * A click on the map adds a control point at the end of the route, drawn as a marker, and
 * clears the selection; dragging a marker moves its point. Clicking a marker selects its
 * point, or clears the selection if it was selected; clicking a calculated point of the
 * route does the same for it. Double-clicking either makes it a waypoint, or a plain point
 * again, and selects it. Escape clears the selection too. The side panel shows the
 * selected control point; Delete (or Backspace) removes it, after asking if it is a waypoint.
 */
export function App() {
  // The route: its control points, in order, and the segments between them. App keeps it,
  // and gives its points to the map and the side panel. Routing a segment keeps the same
  // `controlPoints` array, so the markers are not drawn again for it.
  const [route, setRoute] = useState<Route>(EMPTY_ROUTE);
  const { controlPoints } = route;
  const [selection, setSelection] = useState<Selection>(null);
  // The control point waiting for the user to confirm its removal, if any.
  const [pointToConfirm, setPointToConfirm] = useState<ControlPointId | null>(null);
  // Routes the segments that need it, and gives each its line. The segments that failed
  // are shown at the top of the side panel.
  // How many waypoints routing removed since the user last closed the alert about them.
  const [droppedCount, setDroppedCount] = useState(0);
  const routingFailures = useSegmentRouting(
    route,
    (ends: SegmentEnds, geometry: readonly GeoPoint[]) => {
      // The waypoints the new line drops, counted on the route of the last render, which
      // the hook's callback always sees. The update itself uses the current route.
      const dropped = droppedWaypoints(route, setSegmentGeometry(route, ends, geometry));
      setRoute((current) => setSegmentGeometry(current, ends, geometry));
      if (dropped.length > 0) setDroppedCount((count) => count + dropped.length);
    },
  );
  // Each control point is drawn as a marker with its number. useMemo keeps the same list
  // until the points change, so the map does not draw its markers again on every render.
  const markers = useMemo<readonly MapMarker[]>(
    () =>
      controlPoints.map((point, index) => ({
        ...point,
        label: String(index + 1),
        // Control points that are waypoints stand out, as on the route.
        emphasized: point.waypoint !== undefined,
      })),
    [controlPoints],
  );
  // Each segment is drawn as a line: its route along the roads once routed, or a dashed
  // straight line between its two points while it needs routing.
  const lines = useMemo<readonly MapLine[]>(
    () =>
      route.segments.flatMap((segment, index) => {
        const from = controlPoints[index];
        const to = controlPoints[index + 1];
        // Both exist by the route's rule; the check narrows them for the compiler.
        if (from === undefined || to === undefined) return [];
        const id = `${from.id}>${to.id}`;
        return segment.geometry === null
          ? [{ id, coordinates: [from.position, to.position], dashed: true }]
          : [{ id, coordinates: segment.geometry.map((point) => point.position) }];
      }),
    [route.segments, controlPoints],
  );
  // The calculated points of the routed segments, drawn so that any can become a waypoint.
  // Not the first and last of each line: they meet the control points, drawn as markers.
  // Calculated points have no ids: the map ids are their segment and index, which each
  // point also keeps, to select it when it is clicked.
  const calculatedPoints = useMemo<readonly CalculatedMapPoint[]>(
    () =>
      route.segments.flatMap((segment, segmentIndex) =>
        (segment.geometry ?? []).flatMap(({ position, waypoint }, index, line) =>
          index === 0 || index === line.length - 1
            ? []
            : [
                {
                  id: routePointMapId(segmentIndex, index),
                  segment: segmentIndex,
                  index,
                  position,
                  // Waypoints stand out, and are shown at every zoom.
                  emphasized: waypoint !== undefined,
                },
              ],
        ),
      ),
    [route.segments],
  );
  // The selected calculated point is drawn as selected only while it is still in the route.
  const selectedPointId =
    selection?.kind === 'routePoint' && selectedRoutePoint(route, selection) !== undefined
      ? routePointMapId(selection.segment, selection.index)
      : undefined;

  function removeSelected() {
    if (selection?.kind === 'controlPoint') handleRemoveControlPoint(selection.id);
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
    const point: ControlPoint = { id: controlPointId(crypto.randomUUID()), position };
    // The updater form gets the current route, so quick clicks never lose a point.
    setRoute((current) => withEndWaypoints(addControlPoint(current, point)));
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

  function handleSetWaypoint(at: RoutePointRef) {
    const waypoint = createWaypoint(waypointId(crypto.randomUUID()));
    setRoute((current) => setWaypoint(current, at, waypoint));
  }

  function handleRemoveWaypoint(id: WaypointId) {
    // The ends keep theirs: if one lost it, it gets an automatic one again.
    setRoute((current) => withEndWaypoints(removeWaypoint(current, id)));
  }

  function handleMarkReviewed(id: WaypointId) {
    setRoute((current) => markWaypointReviewed(current, id));
  }

  /**
   * Makes the point a waypoint, or a plain point again if it is one. The first and last
   * control points are always waypoints, so theirs stays.
   */
  function toggleWaypoint(at: RoutePointRef) {
    if (at.kind === 'controlPoint' && isEnd(route, at.id)) return;
    const waypoint = waypointAt(route, at);
    if (waypoint === undefined) handleSetWaypoint(at);
    else handleRemoveWaypoint(waypoint.id);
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

  /**
   * Removes a control point, after asking if it is a waypoint the user made, which goes
   * with it. An automatic waypoint (at an end) goes without asking: the route made it.
   */
  function handleRemoveControlPoint(id: ControlPointId) {
    const point = controlPoints.find((candidate) => candidate.id === id);
    if (point?.waypoint === undefined || point.waypoint.automatic) removeNow(id);
    else setPointToConfirm(id);
  }

  function removeNow(id: ControlPointId) {
    setRoute((current) => withEndWaypoints(removeControlPoint(current, id)));
    setSelection(null);
  }

  function handleMarkerDragEnd(id: string, position: GeoPoint) {
    // The markers are the control points, so their ids are control point ids.
    setRoute((current) => moveControlPoint(current, controlPointId(id), position));
  }

  return (
    // AppShell lays out the page: a fixed header, a panel on the left (the navbar), and a
    // main area for the map. Breakpoint 0: the panel stays beside the map on every screen.
    <AppShell
      header={{ height: HEADER_HEIGHT }}
      navbar={{ width: SIDE_PANEL_WIDTH, breakpoint: 0 }}
    >
      <AppShell.Header>
        {/* The app name on the left, the settings button on the right. */}
        <Group h="100%" px="md" justify="space-between">
          <Title order={1} size="h3">
            {APP_NAME}
          </Title>
          <SettingsButton />
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="md">
        {/* The section takes the panel's height and scrolls its content on its own. */}
        <AppShell.Section grow component={ScrollArea}>
          <Stack>
            <DroppedWaypointsAlert
              count={droppedCount}
              onClose={() => {
                setDroppedCount(0);
              }}
            />
            <RouteFailures controlPoints={controlPoints} failures={routingFailures} />
            <SidePanel
              route={route}
              selection={selection}
              onRemoveControlPoint={handleRemoveControlPoint}
              onClearSelection={() => {
                setSelection(null);
              }}
              onSetWaypoint={handleSetWaypoint}
              onRemoveWaypoint={handleRemoveWaypoint}
              onMarkReviewed={handleMarkReviewed}
            />
          </Stack>
        </AppShell.Section>
      </AppShell.Navbar>
      {/* The main area is the whole window height, and AppShell pads it below the
          header and beside the panel, so the map fills exactly the space left. */}
      <AppShell.Main h="100dvh">
        <MapView
          baseMap={DEFAULT_BASE_MAP}
          initialBounds={INITIAL_BOUNDS}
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
        />
      </AppShell.Main>
      <ConfirmRemoveWaypointModal
        opened={pointToConfirm !== null}
        onConfirm={() => {
          if (pointToConfirm !== null) removeNow(pointToConfirm);
          setPointToConfirm(null);
        }}
        onCancel={() => {
          setPointToConfirm(null);
        }}
      />
    </AppShell>
  );
}
