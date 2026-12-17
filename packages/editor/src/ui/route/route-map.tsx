// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  controlPointId,
  type ControlPointId,
  type GeoPoint,
  routePointAt,
  type RoutePointRef,
  touchesEditedSegment,
} from '@roadbook-maker/core';
import type { LngLatBoundsLike } from 'maplibre-gl';
import { useMemo } from 'react';

import { useRouteStore } from '../../state/route-store-context';
import { DEFAULT_BASE_MAP } from '../map/base-maps';
import type { MapFocusPoint } from '../map/map-types';
import { MapView } from '../map/map-view';
import { useMapColorScheme } from '../map/use-map-color-scheme';
import type { SelectedPoint } from '../selection';
import { useConfirmation } from '../use-confirmation';
import type { RouteSelection } from '../use-route-selection';
import { ConfirmMovePointModal } from './confirm-move-point-modal';
import { calculatedMapPoints, controlPointMarkers, segmentLines } from './route-map-presenter';

/**
 * The area shown when the editor opens: mainland Spain and the Balearic Islands,
 * where the app is mostly used (AGENTS.md §1.1).
 */
const INITIAL_BOUNDS: LngLatBoundsLike = [
  [-9.5, 35.9],
  [4.4, 43.9],
];

/** Props of {@link RouteMap}. */
export interface RouteMapProps {
  /** The selection, which the map shows and changes. */
  readonly selection: RouteSelection;
  /** The area to move the map to, such as an opened route: a new object each time. */
  readonly focusBounds: LngLatBoundsLike | undefined;
  /** The point to move the map to, such as a waypoint picked in the list: a new object each time. */
  readonly focusPoint?: MapFocusPoint;
}

/**
 * The map with the route of the store drawn on it, and what the user does on it.
 *
 * A click on the map adds a control point at the end of the route, drawn as a marker, and
 * clears the selection; dragging a marker moves its point (after asking, if a segment next to
 * it has changes made by hand, which routing it again discards), and dragging a calculated
 * point moves it, keeping its segment's line otherwise. Clicking a marker selects its point,
 * or clears the selection if it was selected; clicking a calculated point of the route does
 * the same for it. Double-clicking either makes it a waypoint, or a plain point again, and
 * selects it. Double-clicking a routed line elsewhere inserts a point there, or takes the
 * point already there, and selects it.
 */
export function RouteMap({ selection, focusBounds, focusPoint }: RouteMapProps) {
  // Routing a segment keeps the same `controlPoints` array, so the markers are not drawn
  // again for it.
  const route = useRouteStore((state) => state.route);
  const { controlPoints } = route;
  const addControlPoint = useRouteStore((state) => state.addControlPoint);
  const moveControlPoint = useRouteStore((state) => state.moveControlPoint);
  const moveRoutePoint = useRouteStore((state) => state.moveRoutePoint);
  const insertRoutePoint = useRouteStore((state) => state.insertRoutePoint);
  const toggleWaypoint = useRouteStore((state) => state.toggleWaypoint);
  const { select, clearSelection, toggleSelection, followMovedPoint } = selection;
  // Light or dark, from the map theme setting.
  const mapColorScheme = useMapColorScheme();
  // A control point move waiting for the user's answer.
  const move = useConfirmation<{ id: ControlPointId; position: GeoPoint }>(({ id, position }) => {
    moveControlPoint(id, position);
  });
  // What the map draws, from the route's presenter. useMemo keeps the same lists until
  // their part of the route changes, so the map does not draw them again on every render.
  const markers = useMemo(() => controlPointMarkers(controlPoints), [controlPoints]);
  const lines = useMemo(
    () => segmentLines(controlPoints, route.segments),
    [controlPoints, route.segments],
  );
  const calculatedPoints = useMemo(
    () => calculatedMapPoints(controlPoints, route.segments),
    [controlPoints, route.segments],
  );

  function handleMapClick(position: GeoPoint) {
    addControlPoint(position);
    clearSelection();
  }

  /** The point of the marker `id`, and where it is; `undefined` if it is not in the route. */
  function markerPoint(id: string): SelectedPoint | undefined {
    // The markers are the control points, so their ids are control point ids.
    const at: RoutePointRef = { control: controlPointId(id), offset: 0 };
    const point = routePointAt(route, at);
    return point === undefined ? undefined : { at, position: point.position };
  }

  /** The calculated point `id` of the map, and where it is; `undefined` if there is none. */
  function calculatedPoint(id: string): SelectedPoint | undefined {
    const point = calculatedPoints.find((candidate) => candidate.id === id);
    if (point === undefined) return undefined;
    return { at: point.at, position: point.position };
  }

  function handleMarkerClick(id: string) {
    const point = markerPoint(id);
    if (point !== undefined) toggleSelection(point);
  }

  function handlePointClick(id: string) {
    const point = calculatedPoint(id);
    if (point !== undefined) toggleSelection(point);
  }

  // A double-click toggles the waypoint and leaves the point selected. Its two clicks have
  // just selected the point and cleared the selection again.
  function toggleWaypointAndSelect(point: SelectedPoint | undefined) {
    if (point === undefined) return;
    toggleWaypoint(point.at);
    select(point);
  }

  function handleMarkerDoubleClick(id: string) {
    toggleWaypointAndSelect(markerPoint(id));
  }

  function handlePointDoubleClick(id: string) {
    toggleWaypointAndSelect(calculatedPoint(id));
  }

  // A double-click on a line, away from its points, inserts a point there and selects it, so
  // it can be dragged, or double-clicked to make it a waypoint. Near a point, it selects that
  // point instead.
  function handleLineDoubleClick(id: string, position: GeoPoint) {
    const line = lines.find((candidate) => candidate.id === id);
    if (line === undefined) return;
    const placed = insertRoutePoint(line.segment, position);
    if (placed !== undefined) select(placed);
  }

  // A dropped marker moves its control point, after asking if that discards changes made by
  // hand to a segment next to it. Until then the marker stays where it was.
  function handleMarkerDragEnd(id: string, position: GeoPoint) {
    // The markers are the control points, so their ids are control point ids.
    const pointId = controlPointId(id);
    if (touchesEditedSegment(route, pointId)) move.ask({ id: pointId, position });
    else moveControlPoint(pointId, position);
  }

  // A dropped calculated point moves, and its segment stays routed. If it was selected, it
  // stays selected: the selection follows it to its new position.
  function handlePointDragEnd(id: string, position: GeoPoint) {
    const point = calculatedPoint(id);
    if (point === undefined) return;
    moveRoutePoint(point.at, position);
    followMovedPoint(point.at, point.position, position);
  }

  return (
    <>
      <MapView
        baseMap={DEFAULT_BASE_MAP}
        colorScheme={mapColorScheme}
        initialBounds={INITIAL_BOUNDS}
        focusBounds={focusBounds}
        focusPoint={focusPoint}
        markers={markers}
        lines={lines}
        points={calculatedPoints}
        selectedMarkerId={selection.selectedMarkerId}
        selectedPointId={selection.selectedPointId}
        onMapClick={handleMapClick}
        onMarkerDragEnd={handleMarkerDragEnd}
        onMarkerClick={handleMarkerClick}
        onPointClick={handlePointClick}
        onMarkerDoubleClick={handleMarkerDoubleClick}
        onPointDoubleClick={handlePointDoubleClick}
        onLineDoubleClick={handleLineDoubleClick}
        onPointDragEnd={handlePointDragEnd}
      />
      <ConfirmMovePointModal opened={move.opened} onConfirm={move.confirm} onCancel={move.cancel} />
    </>
  );
}
