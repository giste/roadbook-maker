// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * Public API of `@roadbook-maker/core`: the roadbook domain model, the JSON format
 * and the calculations, in pure TypeScript with no browser or UI dependencies.
 *
 * Other packages import only from here, never from internal files.
 *
 * @packageDocumentation
 */

export { type ControlPoint, controlPointId, type ControlPointId } from './domain/control-point';
export { geoPoint, type GeoPoint, type GeoPointError, isSamePosition } from './domain/geo-point';
export { comesSoonAfterPrevious } from './domain/short-distance';
export { type GeoBounds, routeBounds } from './domain/route-bounds';
export { type RoutePoint } from './domain/route-point';
export {
  deleteRoutePoint,
  insertRoutePoint,
  type InsertedRoutePoint,
  moveRoutePoint,
} from './domain/route-point-edits';
export {
  confirmWaypoint,
  droppedWaypoints,
  ensureEndWaypoints,
  isEndControlPoint,
  removeWaypoint,
  routePointAt,
  type RoutePointRef,
  routeWaypoints,
  setWaypoint,
  setWaypointTulip,
  waypointAt,
} from './domain/route-waypoints';
export {
  addControlPoint,
  EMPTY_ROUTE,
  innerPoints,
  linePositions,
  moveControlPoint,
  pendingSegments,
  POINT_SNAP_METRES,
  removeControlPoint,
  type Route,
  type PendingSegment,
  type RoutedSegment,
  type Segment,
  type SegmentEnds,
  touchesEditedSegment,
} from './domain/route';
export {
  setSegmentGeometry,
  WAYPOINT_MATCH_METRES,
  type WaypointProposals,
} from './domain/segment-geometry';
export { pointRemovalLosses, type PointRemovalLosses } from './domain/point-removal';
export {
  type CanvasPoint,
  removeRoad,
  ROAD_TYPES,
  type Road,
  type RoadRef,
  type RoadType,
  setRoadType,
  type Track,
  TULIP_CANVAS,
  type Tulip,
  wholeCanvasPoint,
} from './domain/tulip';
export { addRoad } from './domain/add-road';
export { addHandle, removeHandle } from './domain/road-handles';
export { defaultTulip } from './domain/default-tulip';
export {
  createWaypoint,
  markForReview,
  type PlacedWaypoint,
  tulipOf,
  type Waypoint,
  waypointId,
  type WaypointId,
  type WaypointStatus,
} from './domain/waypoint';
export { type WaypointDetails, waypointDetails } from './domain/waypoint-details';
export { parseRoadbookJson, type RoadbookFileError } from './format/parse-roadbook';
export { serializeRoute } from './format/serialize-roadbook';
export { err, ok, type Err, type Ok, type Result } from './result';
