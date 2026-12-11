// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { GeoPoint } from '../domain/geo-point';
import type { Route, Segment } from '../domain/route';
import type { Waypoint } from '../domain/waypoint';
import { waypointDistances } from '../domain/waypoint-distances';
import type {
  ControlPointV1,
  PendingSegmentV1,
  PositionV1,
  RoadbookFileV1,
  RoutedSegmentV1,
  WaypointV1,
} from './roadbook-file-v1';

/**
 * Turns a route into the JSON text of a roadbook file, in the current format version (1).
 *
 * The file holds the route, as the editor needs it to open the file again, and every waypoint
 * with its distances precomputed, for apps that only read the roadbook. The text is indented,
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
    waypoints: waypointDistances(route).map(({ waypoint, position, total, fromPrevious }, i) => ({
      number: i + 1,
      id: waypoint.id,
      position: toPosition(position),
      // JSON has no undefined: an unknown distance is null.
      total: total ?? null,
      fromPrevious: fromPrevious ?? null,
    })),
  };
}

function toSegment(segment: Segment): RoutedSegmentV1 | PendingSegmentV1 {
  if (segment.geometry === null) {
    return {
      mode: 'routed',
      geometry: null,
      keptWaypoints: segment.keptWaypoints.map(({ position, waypoint }) => ({
        position: toPosition(position),
        waypoint: toWaypoint(waypoint),
      })),
    };
  }
  const { geometry } = segment;
  return {
    mode: 'routed',
    geometry: geometry.map(({ position }) => toPosition(position)),
    // Only the inner points: the ends meet the control points, which hold their waypoints.
    waypoints: geometry.flatMap(({ waypoint }, index) =>
      waypoint === undefined || index === 0 || index === geometry.length - 1
        ? []
        : [{ index, waypoint: toWaypoint(waypoint) }],
    ),
  };
}

function toPosition({ lon, lat }: GeoPoint): PositionV1 {
  return [lon, lat];
}

// Field by field, so that a field added to the domain never reaches the file unnoticed.
function toWaypoint({ id, status, automatic }: Waypoint): WaypointV1 {
  return { id, status, automatic };
}
