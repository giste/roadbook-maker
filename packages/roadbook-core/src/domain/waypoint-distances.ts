// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { distanceInMetres } from './geo-distance';
import type { GeoPoint } from './geo-point';
import type { Route } from './route';
import type { RoutePointRef } from './route-waypoints';
import type { Waypoint } from './waypoint';

/** A waypoint of a route, with where it is and its distances along the route. */
export interface WaypointDistance {
  readonly waypoint: Waypoint;
  /** Its point, to find it again right away (for example, to select it). */
  readonly at: RoutePointRef;
  readonly position: GeoPoint;
  /**
   * The distance along the route from the previous waypoint, in metres: 0 for the first.
   * `undefined` while a segment before it needs routing.
   */
  readonly fromPrevious: number | undefined;
  /**
   * The distance along the route from the start, in metres: what the odometer's total
   * shows there. `undefined` while a segment before it needs routing.
   */
  readonly total: number | undefined;
}

/**
 * The waypoints of `route` in route order, with their distances along the route: on the
 * control points and on the calculated points of the routed lines.
 *
 * It walks the route once, from the start, adding up the distances between consecutive
 * points of each routed line in two sums: one from the start, for `total`, and one from the
 * last waypoint, for `fromPrevious`, which starts again at each waypoint. The lines are
 * measured as the router gave them, from end to end. A segment that needs routing has no
 * line yet: every `total` after it is unknown until it is routed, but only the
 * `fromPrevious` of the next waypoint, whose stretch crosses it. The waypoints that segment
 * kept are left out until then, as they have no point yet.
 */
export function waypointDistances(route: Route): WaypointDistance[] {
  const result: WaypointDistance[] = [];
  // The distance walked from the start, or undefined once a segment needs routing.
  let walked: number | undefined = 0;
  // The distance walked from the last waypoint, or undefined if a segment that needs
  // routing is in between.
  let sincePrevious: number | undefined = 0;

  /** Adds a waypoint to the result, with the distances walked so far. */
  function recordWaypoint(waypoint: Waypoint, at: RoutePointRef, position: GeoPoint) {
    // The first waypoint has no previous one.
    const fromPrevious = result.length === 0 ? 0 : sincePrevious;
    result.push({ waypoint, at, position, fromPrevious, total: walked });
    sincePrevious = 0;
  }

  route.controlPoints.forEach((controlPoint, i) => {
    if (controlPoint.waypoint !== undefined) {
      recordWaypoint(
        controlPoint.waypoint,
        { kind: 'controlPoint', id: controlPoint.id },
        controlPoint.position,
      );
    }
    const segment = route.segments[i];
    if (segment === undefined) return;
    const { geometry } = segment;
    if (geometry === null) {
      walked = undefined;
      sincePrevious = undefined;
      return;
    }
    // From the second point: each adds its distance from the point before it. The last
    // point meets the next control point, which records its own waypoint.
    for (let index = 1; index < geometry.length; index++) {
      const from = geometry[index - 1];
      const point = geometry[index];
      // Both exist inside the loop's range; the check narrows them for the compiler.
      if (from === undefined || point === undefined) continue;
      const distance = distanceInMetres(from.position, point.position);
      if (walked !== undefined) walked += distance;
      if (sincePrevious !== undefined) sincePrevious += distance;
      const isInner = index < geometry.length - 1;
      if (isInner && point.waypoint !== undefined) {
        recordWaypoint(point.waypoint, { kind: 'calculated', segment: i, index }, point.position);
      }
    }
  });
  return result;
}
