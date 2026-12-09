// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { ControlPoint, ControlPointId } from './control-point';
import type { GeoPoint } from './geo-point';
import type { RoutePoint } from './route-point';
import { markForReview } from './waypoint';

/** The line between two consecutive control points of a {@link Route}. */
export interface Segment {
  /**
   * The line from the first point to the second, as the router placed it on the roads, or
   * `null` while the segment needs routing. Its first and last points meet the control
   * points and never carry a waypoint: a waypoint there belongs to the control point.
   */
  readonly geometry: readonly RoutePoint[] | null;
}

/**
 * The control points of a route, in order, and the segments between them: `segments[i]`
 * joins `controlPoints[i]` and `controlPoints[i + 1]`, so there is one segment less than
 * points (none for zero or one point). Only the functions below create routes, so this
 * always holds.
 *
 * Each segment keeps its line until a change touches one of its two points, so editing
 * the route re-routes only what changed.
 */
export interface Route {
  readonly controlPoints: readonly ControlPoint[];
  readonly segments: readonly Segment[];
}

/** The two control points at the ends of a segment. */
export interface SegmentEnds {
  readonly from: ControlPoint;
  readonly to: ControlPoint;
}

/** A route with no points. */
export const EMPTY_ROUTE: Route = { controlPoints: [], segments: [] };

/** A new segment that needs routing. A new object each time, so each segment is its own. */
function pendingSegment(): Segment {
  return { geometry: null };
}

/**
 * Adds a control point at the end of the route. The new segment from the last point to it
 * needs routing; the first point has no segment.
 *
 * @returns A new route; the other segments are the same objects.
 */
export function addControlPoint(route: Route, point: ControlPoint): Route {
  const segments = route.controlPoints.length === 0 ? [] : [...route.segments, pendingSegment()];
  return { controlPoints: [...route.controlPoints, point], segments };
}

/**
 * Moves a control point. The segments before and after it need routing; the others keep
 * their lines. If the point is a waypoint, the waypoint moves with it and needs review,
 * since its tulip may no longer match the roads.
 *
 * @returns A new route, or `route` itself if no point has `id`.
 */
export function moveControlPoint(route: Route, id: ControlPointId, position: GeoPoint): Route {
  const index = route.controlPoints.findIndex((point) => point.id === id);
  if (index === -1) return route;
  return {
    controlPoints: route.controlPoints.map((point, i) => {
      if (i !== index) return point;
      const { waypoint } = point;
      return waypoint === undefined
        ? { ...point, position }
        : { ...point, position, waypoint: markForReview(waypoint) };
    }),
    // Segment index - 1 ends at the point, segment index starts at it.
    segments: route.segments.map((segment, i) =>
      i === index - 1 || i === index ? pendingSegment() : segment,
    ),
  };
}

/**
 * Removes a control point. The first or last point takes its only segment with it. A point
 * in between joins its two segments into one, from the previous point to the next, which
 * needs routing. The other segments keep their lines.
 *
 * @returns A new route, or `route` itself if no point has `id`.
 */
export function removeControlPoint(route: Route, id: ControlPointId): Route {
  const { controlPoints, segments } = route;
  const index = controlPoints.findIndex((point) => point.id === id);
  if (index === -1) return route;

  const remaining = controlPoints.filter((point) => point.id !== id);
  const last = controlPoints.length - 1;
  if (index === 0) return { controlPoints: remaining, segments: segments.slice(1) };
  if (index === last) return { controlPoints: remaining, segments: segments.slice(0, -1) };
  return {
    controlPoints: remaining,
    segments: [...segments.slice(0, index - 1), pendingSegment(), ...segments.slice(index + 1)],
  };
}

/**
 * The segments that need routing, as the control points at their ends, in route order.
 */
export function pendingSegments(route: Route): SegmentEnds[] {
  const { controlPoints, segments } = route;
  return segments.flatMap((segment, i) => {
    const from = controlPoints[i];
    const to = controlPoints[i + 1];
    // Both exist by the route's rule; the check narrows them for the compiler.
    if (segment.geometry !== null || from === undefined || to === undefined) return [];
    return [{ from, to }];
  });
}

/** Tells whether two control points are the same point at the same position. */
function samePoint(a: ControlPoint | undefined, b: ControlPoint): boolean {
  return a?.id === b.id && a.position.lon === b.position.lon && a.position.lat === b.position.lat;
}

/**
 * Gives the segment between `ends.from` and `ends.to` its line. It applies only if that
 * segment still exists, still needs routing, and both points are still where they were
 * when the line was asked for, so an answer that arrives after the route changed is
 * ignored.
 *
 * @param ends - The control points the line was asked for, as {@link pendingSegments}
 *   gave them.
 * @param geometry - The line from `ends.from` to `ends.to`, as the router gave it. Its
 *   points become route points with no waypoint.
 * @returns A new route, or `route` itself if the answer no longer applies.
 */
export function setSegmentGeometry(
  route: Route,
  ends: SegmentEnds,
  geometry: readonly GeoPoint[],
): Route {
  const { controlPoints, segments } = route;
  const index = segments.findIndex(
    (segment, i) =>
      segment.geometry === null &&
      samePoint(controlPoints[i], ends.from) &&
      samePoint(controlPoints[i + 1], ends.to),
  );
  if (index === -1) return route;
  return {
    controlPoints,
    segments: segments.map((segment, i) =>
      i === index ? { geometry: geometry.map((position) => ({ position })) } : segment,
    ),
  };
}
