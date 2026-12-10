// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { ControlPointId } from './control-point';
import { distanceInMetres } from './geo-distance';
import { nearestOnLine } from './geo-line';
import type { GeoPoint } from './geo-point';
import { type Route, type Segment, segmentWaypoints } from './route';
import type { RoutePoint } from './route-point';
import { createWaypoint, type PlacedWaypoint, type Waypoint, type WaypointId } from './waypoint';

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

/** A copy of `segment` whose point at `index` is `point`. A segment with no line is kept. */
function withPoint(segment: Segment, index: number, point: RoutePoint): Segment {
  if (segment.geometry === null) return segment;
  return { geometry: segment.geometry.map((p, i) => (i === index ? point : p)) };
}

/** Whether the control point `id` is the first or the last of `route`. */
export function isEndControlPoint(route: Route, id: ControlPointId): boolean {
  const { controlPoints } = route;
  return controlPoints[0]?.id === id || controlPoints.at(-1)?.id === id;
}

/**
 * The waypoint on the point `at` of `route`, or `undefined` if that point is not a waypoint
 * or there is no such point.
 */
export function waypointAt(route: Route, at: RoutePointRef): Waypoint | undefined {
  if (at.kind === 'controlPoint') {
    return route.controlPoints.find((point) => point.id === at.id)?.waypoint;
  }
  return route.segments[at.segment]?.geometry?.[at.index]?.waypoint;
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
 * How close, in metres, a point of a line must be to where a waypoint goes on that line for
 * the waypoint to go on that point, instead of on a new point.
 */
export const POINT_SNAP_METRES = 1;

/**
 * Marks a place anywhere on a routed segment's line as a waypoint, such as a petrol station
 * on a straight road with no calculated point there. `position` is projected onto the line:
 * the point within {@link POINT_SNAP_METRES} of that place gets the waypoint, as with
 * {@link setWaypoint}; if there is none, a new calculated point is inserted there. The line
 * keeps its shape, since the new point is on it.
 *
 * @param segment - The index of the segment.
 * @param position - Where the user pointed, such as a double-click near the line.
 * @param waypoint - The new waypoint, for example from `createWaypoint`.
 * @returns A new route, or `route` itself if there is no such routed segment, the place is
 *   at an end of the line (whose waypoint belongs to the control point), or its point is
 *   already a waypoint. Only the touched segment is a new object.
 */
export function setWaypointOnLine(
  route: Route,
  segment: number,
  position: GeoPoint,
  waypoint: Waypoint,
): Route {
  const geometry = route.segments[segment]?.geometry;
  if (geometry == null) return route;
  const nearest = nearestOnLine(
    geometry.map((point) => point.position),
    position,
  );
  if (nearest === undefined) return route;

  // The place is on the stretch from point `index` to the next one: if one of them is that
  // close, the waypoint goes on it.
  const { index } = nearest;
  const snapped = [index, index + 1].find((i) => {
    const point = geometry[i];
    return (
      point !== undefined && distanceInMetres(point.position, nearest.position) <= POINT_SNAP_METRES
    );
  });
  if (snapped !== undefined) {
    return setWaypoint(route, { kind: 'calculated', segment, index: snapped }, waypoint);
  }

  const inserted: RoutePoint = { position: nearest.position, waypoint };
  return {
    ...route,
    segments: route.segments.map((s, i) =>
      i === segment ? { geometry: geometry.toSpliced(index + 1, 0, inserted) } : s,
    ),
  };
}

/**
 * Replaces the point that has the waypoint `id` with `change(point)`, wherever it is: on a
 * control point or on a calculated point.
 *
 * @returns A new route, or `route` itself if no point has that waypoint.
 */
function changePointOfWaypoint(
  route: Route,
  id: WaypointId,
  change: <T extends WithWaypoint>(point: T) => T,
): Route {
  const controlPoint = route.controlPoints.find((p) => p.waypoint?.id === id);
  if (controlPoint !== undefined) {
    return {
      ...route,
      controlPoints: route.controlPoints.map((p) => (p === controlPoint ? change(p) : p)),
    };
  }

  for (const [segmentIndex, segment] of route.segments.entries()) {
    const index = segment.geometry?.findIndex((p) => p.waypoint?.id === id) ?? -1;
    const point = segment.geometry?.[index];
    if (point === undefined) continue;
    return {
      ...route,
      segments: route.segments.map((s, i) =>
        i === segmentIndex ? withPoint(segment, index, change(point)) : s,
      ),
    };
  }
  return route;
}

/**
 * Turns the waypoint with `id` back into a plain point. The point itself stays.
 *
 * @returns A new route, or `route` itself if no point has that waypoint.
 */
export function removeWaypoint(route: Route, id: WaypointId): Route {
  return changePointOfWaypoint(route, id, withoutWaypoint);
}

/**
 * Makes the waypoint with `id` `confirmed`: the user accepted a proposed waypoint, or
 * checked one that needed review after its point moved.
 *
 * @returns A new route, or `route` itself if no point has that waypoint.
 */
export function confirmWaypoint(route: Route, id: WaypointId): Route {
  return changePointOfWaypoint(route, id, (point) =>
    point.waypoint === undefined
      ? point
      : { ...point, waypoint: { ...point.waypoint, status: 'confirmed' } },
  );
}

/**
 * Every waypoint of the route, in route order: each control point, then the waypoints of
 * the segment that starts at it. A segment that needs routing gives the waypoints it kept
 * from its old line, at their old positions.
 */
export function routeWaypoints(route: Route): PlacedWaypoint[] {
  return route.controlPoints.flatMap((controlPoint, i) => {
    const segment = route.segments[i];
    const own: PlacedWaypoint[] =
      controlPoint.waypoint === undefined
        ? []
        : [{ waypoint: controlPoint.waypoint, position: controlPoint.position }];
    return segment === undefined ? own : [...own, ...segmentWaypoints(segment)];
  });
}

/**
 * Keeps the rule that the first and last control points are always waypoints. An end with
 * no waypoint gets an automatic one; a point in between with an automatic waypoint (an end
 * that is no longer one) loses it. Waypoints the user made are never touched. A route with
 * one point gives it a waypoint: it is both the start and the finish.
 *
 * Call it after every change to the control points.
 *
 * @param newId - Makes the id of each new waypoint. The core cannot create UUIDs, so the
 *   editor gives it.
 * @returns A new route, or `route` itself if nothing changed. Only the changed control
 *   points are new objects.
 */
export function ensureEndWaypoints(route: Route, newId: () => WaypointId): Route {
  const last = route.controlPoints.length - 1;
  const controlPoints = route.controlPoints.map((point, i) => {
    const isEnd = i === 0 || i === last;
    if (isEnd && point.waypoint === undefined) {
      return { ...point, waypoint: createWaypoint(newId(), { automatic: true }) };
    }
    if (!isEnd && point.waypoint?.automatic === true) return withoutWaypoint(point);
    return point;
  });
  // A point that changed is a new object.
  const changed = controlPoints.some((point, i) => point !== route.controlPoints[i]);
  return changed ? { ...route, controlPoints } : route;
}

/**
 * The waypoints of `before` that are no longer in `after`, in route order. For example,
 * those a segment dropped when it got its new line, because their road is no longer on the
 * route. Proposed waypoints are left out: the user never accepted them, so losing one is
 * not worth telling.
 */
export function droppedWaypoints(before: Route, after: Route): Waypoint[] {
  const kept = new Set(routeWaypoints(after).map(({ waypoint }) => waypoint.id));
  return routeWaypoints(before)
    .map(({ waypoint }) => waypoint)
    .filter((waypoint) => waypoint.status !== 'proposed' && !kept.has(waypoint.id));
}
