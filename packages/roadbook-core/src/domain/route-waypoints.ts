// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { ControlPointId } from './control-point';
import {
  innerPoints,
  replaceSegment,
  type Route,
  type RoutedLine,
  type Segment,
  segmentWaypoints,
} from './route';
import type { RoutePoint } from './route-point';
import type { Tulip } from './tulip';
import { createWaypoint, type PlacedWaypoint, type Waypoint, type WaypointId } from './waypoint';

/**
 * Which point of a route: a control point, by its id, at offset 0, or a calculated point of
 * the line of the segment that starts at that control point, by its place in that line (1
 * is the first point after the control point). The ends of a line are the control points,
 * so the last point of a line is the next control point, at offset 0: each point has one
 * reference only.
 *
 * Offsets change whenever their line does, so a reference to a calculated point is used
 * right away (for example, for the point the user just clicked) and never stored.
 */
export interface RoutePointRef {
  readonly control: ControlPointId;
  readonly offset: number;
}

/** Where a calculated point is: its segment, that segment's line, and its place in it. */
export interface LinePoint {
  readonly segment: number;
  readonly line: RoutedLine;
  /** Its index in the line's inner points: its offset minus 1. */
  readonly index: number;
  readonly point: RoutePoint;
}

/**
 * Where the calculated point `at` is, if it is an inner point of a routed segment's line;
 * `undefined` for a control point (offset 0), an unknown control point, a segment that
 * needs routing, or an offset outside the inner points of its line.
 */
export function linePointAt(route: Route, at: RoutePointRef): LinePoint | undefined {
  if (at.offset === 0) return undefined;
  // Segment i starts at control point i.
  const segment = route.controlPoints.findIndex((point) => point.id === at.control);
  const line = route.segments[segment]?.line;
  // Offset 1 is the first inner point.
  const index = at.offset - 1;
  const point = line?.inner[index];
  if (line == null || point === undefined) return undefined;
  return { segment, line, index, point };
}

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

/**
 * A copy of `segment` whose inner point at `index` is `point`. A segment with no line is
 * kept.
 */
function withPoint(segment: Segment, index: number, point: RoutePoint): Segment {
  if (segment.line === null) return segment;
  const inner = segment.line.inner.map((p, i) => (i === index ? point : p));
  // The spreads keep the rest of the segment, such as whether the user edited it, and the
  // ends of the line.
  return { ...segment, line: { ...segment.line, inner } };
}

/** Whether the control point `id` is the first or the last of `route`. */
export function isEndControlPoint(route: Route, id: ControlPointId): boolean {
  const { controlPoints } = route;
  return controlPoints[0]?.id === id || controlPoints.at(-1)?.id === id;
}

/**
 * The point `at` of `route`: its position and its waypoint, if it is one. A control point is
 * given as it is, which also has its id.
 *
 * @returns The point, or `undefined` if there is no such point: an unknown control point, a
 *   segment that needs routing, or an offset outside the inner points of its line (see
 *   {@link linePointAt}).
 */
export function routePointAt(route: Route, at: RoutePointRef): RoutePoint | undefined {
  if (at.offset === 0) return route.controlPoints.find((point) => point.id === at.control);
  return linePointAt(route, at)?.point;
}

/**
 * The waypoint on the point `at` of `route`, or `undefined` if that point is not a waypoint
 * or there is no such point.
 */
export function waypointAt(route: Route, at: RoutePointRef): Waypoint | undefined {
  return routePointAt(route, at)?.waypoint;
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
  if (at.offset === 0) {
    const point = route.controlPoints.find((p) => p.id === at.control);
    if (point === undefined || point.waypoint !== undefined) return route;
    return {
      ...route,
      controlPoints: route.controlPoints.map((p) => (p === point ? { ...p, waypoint } : p)),
    };
  }

  const linePoint = linePointAt(route, at);
  if (linePoint === undefined || linePoint.point.waypoint !== undefined) return route;
  const { segment, index, point } = linePoint;
  // linePointAt found its line, so the segment exists; the check narrows it for the compiler.
  const routed = route.segments[segment];
  if (routed === undefined) return route;
  return replaceSegment(route, segment, withPoint(routed, index, { ...point, waypoint }));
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
    const inner = innerPoints(segment);
    const index = inner.findIndex((p) => p.waypoint?.id === id);
    const point = inner[index];
    if (point === undefined) continue;
    return replaceSegment(route, segmentIndex, withPoint(segment, index, change(point)));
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
 * Gives the waypoint with `id` the tulip the user drew, and makes it `confirmed`: by drawing
 * its tulip, the user accepts a proposed waypoint and checks one that needed review.
 *
 * @returns A new route, or `route` itself if no point has that waypoint.
 */
export function setWaypointTulip(route: Route, id: WaypointId, tulip: Tulip): Route {
  return changePointOfWaypoint(route, id, (point) =>
    point.waypoint === undefined
      ? point
      : { ...point, waypoint: { ...point.waypoint, tulip, status: 'confirmed' } },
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
