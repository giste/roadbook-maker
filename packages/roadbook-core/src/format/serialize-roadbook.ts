// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { GeoPoint } from '../domain/geo-point';
import { innerPoints, linePositions, type Route, type Segment } from '../domain/route';
import type { CanvasPoint, Road, Tulip } from '../domain/tulip';
import { tulipOf, type Waypoint } from '../domain/waypoint';
import { waypointDetails } from '../domain/waypoint-details';
import type {
  CanvasPointV1,
  ControlPointV1,
  PendingSegmentV1,
  PositionV1,
  RoadbookFileV1,
  RoadV1,
  RoutedSegmentV1,
  TulipV1,
  WaypointV1,
} from './roadbook-file-v1';

/**
 * Turns a route into the JSON text of a roadbook file, in the current format version (1).
 *
 * The file holds the route, as the editor needs it to open the file again, with the tulips the
 * user drew, and every waypoint with its distances and the tulip to draw precomputed, for apps
 * that only read the roadbook: they cannot make the default tulip of a waypoint. The text is indented,
 * so that people can read it and compare two versions of a file.
 *
 * @param route - The route to save.
 * @returns The JSON text, valid for the schema of format version 1.
 */
export function serializeRoute(route: Route): string {
  return JSON.stringify(toRoadbookFileV1(route), null, 2);
}

function toRoadbookFileV1(route: Route): RoadbookFileV1 {
  return {
    version: 1,
    route: {
      controlPoints: route.controlPoints.map(({ id, position, waypoint }): ControlPointV1 =>
        waypoint === undefined
          ? { id, position: toPosition(position) }
          : { id, position: toPosition(position), waypoint: toWaypoint(waypoint) },
      ),
      segments: route.segments.map(toSegment),
    },
    waypoints: waypointDetails(route).map(
      ({ waypoint, position, total, fromPrevious, turn }, i) => ({
        number: i + 1,
        id: waypoint.id,
        position: toPosition(position),
        // JSON has no undefined: an unknown distance, or tulip, is null.
        total: total ?? null,
        fromPrevious: fromPrevious ?? null,
        tulip: turn === undefined ? null : toTulip(tulipOf(waypoint, turn)),
      }),
    ),
  };
}

function toSegment(segment: Segment): RoutedSegmentV1 | PendingSegmentV1 {
  if (segment.line === null) {
    return {
      mode: 'routed',
      geometry: null,
      keptWaypoints: segment.keptWaypoints.map(({ position, waypoint }) => ({
        position: toPosition(position),
        waypoint: toWaypoint(waypoint),
      })),
    };
  }
  return {
    mode: 'routed',
    geometry: linePositions(segment).map(toPosition),
    // Only the inner points: the ends meet the control points, which hold their waypoints.
    // Inner point i is point i + 1 of the whole line.
    waypoints: innerPoints(segment).flatMap(({ waypoint }, i) =>
      waypoint === undefined ? [] : [{ index: i + 1, waypoint: toWaypoint(waypoint) }],
    ),
  };
}

function toPosition({ lon, lat }: GeoPoint): PositionV1 {
  return [lon, lat];
}

// Field by field, so that a field added to the domain never reaches the file unnoticed.
function toWaypoint({ id, status, automatic, tulip }: Waypoint): WaypointV1 {
  return tulip === undefined
    ? { id, status, automatic }
    : { id, status, automatic, tulip: toTulip(tulip) };
}

function toTulip({ track, roads }: Tulip): TulipV1 {
  return {
    track: { roadIn: toRoad(track.roadIn), roadOut: toRoad(track.roadOut) },
    roads: roads.map(toRoad),
  };
}

function toRoad({ start, end, type, handles }: Road): RoadV1 {
  const road = { end: toCanvasPoint(end), type, handles: handles.map(toCanvasPoint) };
  // A road without a start starts at the junction: the field is left out, not null.
  return start === undefined ? road : { start: toCanvasPoint(start), ...road };
}

function toCanvasPoint({ x, y }: CanvasPoint): CanvasPointV1 {
  return [x, y];
}
