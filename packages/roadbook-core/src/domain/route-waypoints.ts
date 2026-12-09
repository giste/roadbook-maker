// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { ControlPointId } from './control-point';
import type { GeoPoint } from './geo-point';
import type { Route, Segment } from './route';
import type { RoutePoint } from './route-point';
import type { Waypoint, WaypointId } from './waypoint';

/**
 * Which point of a route: a control point, by its id, or a calculated point, by its
 * segment and its place in that segment's line. The indexes change whenever the route
 * does, so a reference is used right away (for example, for the point the user just
 * clicked) and never stored.
 */
export type RoutePointRef =
  | { readonly kind: 'controlPoint'; readonly id: ControlPointId }
  | { readonly kind: 'calculated'; readonly segment: number; readonly index: number };

/** Anything that can carry a waypoint: a control point or a route point. */
interface WithWaypoint {
  readonly waypoint?: Waypoint;
}

/** A copy of `point` that is not a waypoint. */
function withoutWaypoint<T extends WithWaypoint>(point: T): T {
  // Rest syntax copies every property except `waypoint`, which is left out.
  const { waypoint, ...rest } = point;
  return rest as T;
}

/** A copy of `segment` whose point at `index` is `point`. */
function withPoint(segment: Segment, index: number, point: RoutePoint): Segment {
  return { geometry: segment.geometry?.map((p, i) => (i === index ? point : p)) ?? null };
}

/**
 * Marks a point of the route as a waypoint. A calculated point must be one between the
 * ends of a routed segment's line: the ends meet the control points, so a waypoint there
 * goes on the control point.
 *
 * @param at - The point.
 * @param waypoint - The new waypoint, for example from `createWaypoint`.
 * @returns A new route, or `route` itself if there is no such point or it is already a
 *   waypoint (so its tulip is never replaced by mistake). Only the touched segment is a
 *   new object.
 */
export function setWaypoint(route: Route, at: RoutePointRef, waypoint: Waypoint): Route {
  if (at.kind === 'controlPoint') {
    const point = route.controlPoints.find((p) => p.id === at.id);
    if (point === undefined || point.waypoint !== undefined) return route;
    return {
      ...route,
      controlPoints: route.controlPoints.map((p) => (p === point ? { ...p, waypoint } : p)),
    };
  }

  const segment = route.segments[at.segment];
  const geometry = segment?.geometry;
  if (segment === undefined || geometry == null) return route;
  const isInner = at.index > 0 && at.index < geometry.length - 1;
  const point = geometry[at.index];
  if (!isInner || point === undefined || point.waypoint !== undefined) return route;
  return {
    ...route,
    segments: route.segments.map((s) =>
      s === segment ? withPoint(segment, at.index, { ...point, waypoint }) : s,
    ),
  };
}

/**
 * Turns the waypoint with `id` back into a plain point. The point itself stays.
 *
 * @returns A new route, or `route` itself if no point has that waypoint.
 */
export function removeWaypoint(route: Route, id: WaypointId): Route {
  const controlPoint = route.controlPoints.find((p) => p.waypoint?.id === id);
  if (controlPoint !== undefined) {
    return {
      ...route,
      controlPoints: route.controlPoints.map((p) => (p === controlPoint ? withoutWaypoint(p) : p)),
    };
  }

  for (const [segmentIndex, segment] of route.segments.entries()) {
    const index = segment.geometry?.findIndex((p) => p.waypoint?.id === id) ?? -1;
    const point = segment.geometry?.[index];
    if (point === undefined) continue;
    return {
      ...route,
      segments: route.segments.map((s, i) =>
        i === segmentIndex ? withPoint(segment, index, withoutWaypoint(point)) : s,
      ),
    };
  }
  return route;
}

/** A waypoint of the route, with the position of the point it sits on. */
export interface PlacedWaypoint {
  readonly waypoint: Waypoint;
  readonly position: GeoPoint;
}

/**
 * Every waypoint of the route, in route order: each control point, then the inner points
 * of the line that starts at it. A segment that needs routing has no inner points yet.
 */
export function routeWaypoints(route: Route): PlacedWaypoint[] {
  return route.controlPoints.flatMap((controlPoint, i) => {
    const inner = route.segments[i]?.geometry?.slice(1, -1) ?? [];
    return [controlPoint, ...inner].flatMap(({ waypoint, position }) =>
      waypoint === undefined ? [] : [{ waypoint, position }],
    );
  });
}
