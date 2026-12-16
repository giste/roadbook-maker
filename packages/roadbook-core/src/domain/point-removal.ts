// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { type Route, touchesEditedSegment } from './route';
import { routePointAt, type RoutePointRef } from './route-waypoints';

/** What removing a point of a route loses that the user made, besides the point itself. */
export interface PointRemovalLosses {
  /**
   * Its waypoint (and later its tulip and notes), if the user made or accepted it. Not an
   * automatic one, which the route made at an end, nor a proposed one, which the user never
   * accepted.
   */
  readonly waypoint: boolean;
  /**
   * The changes the user made by hand to the line of a segment next to it, which is routed
   * again or goes with the point. Only a control point has such segments: removing a
   * calculated point is itself a change by hand.
   */
  readonly edits: boolean;
}

/**
 * What removing the point `at` of `route` would lose that the user made, so the editor can
 * ask first. Nothing for a point that does not exist.
 */
export function pointRemovalLosses(route: Route, at: RoutePointRef): PointRemovalLosses {
  const waypoint = routePointAt(route, at)?.waypoint;
  return {
    waypoint: waypoint !== undefined && !waypoint.automatic && waypoint.status !== 'proposed',
    edits: at.offset === 0 && touchesEditedSegment(route, at.control),
  };
}
