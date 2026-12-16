// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { ControlPoint, ControlPointId } from './control-point';
import type { GeoPoint } from './geo-point';
import type { RoutePoint } from './route-point';
import { markForReview, type PlacedWaypoint } from './waypoint';

/**
 * The line between two consecutive control points of a {@link Route}: routed, or waiting
 * for routing. Checking `line === null` tells which one it is.
 */
export type Segment = RoutedSegment | PendingSegment;

/**
 * A segment's line along the roads, as the router placed it, from its first control point to
 * the next. Its ends are only positions: a waypoint there belongs to the control point.
 */
export interface RoutedLine {
  /**
   * Where the line leaves the first control point, on the road. The control point may be
   * off the road, where the user placed it, and the line of the segment before may meet it
   * at a slightly different place, so each line keeps its own ends.
   */
  readonly start: GeoPoint;
  /** The points between the ends, in order: the only ones that can be waypoints. */
  readonly inner: readonly RoutePoint[];
  /** Where the line reaches the next control point, on the road. */
  readonly end: GeoPoint;
}

/** A segment with its line. */
export interface RoutedSegment {
  readonly line: RoutedLine;
  /**
   * Whether the user changed the line by hand: moved, inserted or deleted one of its points.
   * Routing it again discards those changes, so the editor asks first. It is not saved in
   * the roadbook file: an opened route has no edited segments.
   */
  readonly edited?: boolean;
}

/** A segment that needs routing, because one of its points changed. */
export interface PendingSegment {
  readonly line: null;
  /**
   * The waypoints of the line (or lines) it replaces, at their old positions, in route
   * order. They wait here until the new line arrives. Proposed waypoints are not kept: the
   * new line brings its own.
   */
  readonly keptWaypoints: readonly PlacedWaypoint[];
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

/** The positions of `line`, from end to end: point `i` here is point `i - 1` of its inner points. */
export function positionsAlong(line: RoutedLine): GeoPoint[] {
  return [line.start, ...line.inner.map(({ position }) => position), line.end];
}

/**
 * The positions of a segment's line, from end to end, as the router gave them, or as the
 * user edited them; none while the segment needs routing.
 */
export function linePositions(segment: Segment): readonly GeoPoint[] {
  return segment.line === null ? [] : positionsAlong(segment.line);
}

/**
 * The inner points of a segment's line, in order: those between its ends, the only ones
 * that can be waypoints (the ends meet the control points). None while the segment needs
 * routing. Point `i` here is the point at offset `i + 1` of a `RoutePointRef`.
 */
export function innerPoints(segment: Segment): readonly RoutePoint[] {
  return segment.line === null ? [] : segment.line.inner;
}

/**
 * A copy of `route` whose segment at `index` is `segment`. The other segments are the same
 * objects. If there is no segment at `index`, the copy has the same segments.
 */
export function replaceSegment(route: Route, index: number, segment: Segment): Route {
  return { ...route, segments: route.segments.map((s, i) => (i === index ? segment : s)) };
}

/**
 * A new segment that needs routing, keeping the waypoints of `waypoints` that are not
 * proposed. A new object each time, so each segment is its own.
 */
function pendingSegment(waypoints: readonly PlacedWaypoint[] = []): PendingSegment {
  const keptWaypoints = waypoints.filter(({ waypoint }) => waypoint.status !== 'proposed');
  return { line: null, keptWaypoints };
}

/**
 * The waypoints of a segment, in route order: those on the inner points of its line, or,
 * while it needs routing, those it kept from its old line. Not those of its control points.
 */
export function segmentWaypoints(segment: Segment): readonly PlacedWaypoint[] {
  if (segment.line === null) return segment.keptWaypoints;
  return innerPoints(segment).flatMap(({ waypoint, position }) =>
    waypoint === undefined ? [] : [{ waypoint, position }],
  );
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
 * Moves a control point. The segments before and after it need routing, and keep the
 * waypoints of their old lines; the others keep their lines. If the point is a waypoint, the waypoint moves with it and needs review,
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
      i === index - 1 || i === index ? pendingSegment(segmentWaypoints(segment)) : segment,
    ),
  };
}

/**
 * Whether moving or removing the control point `id` would route again a segment whose line
 * the user edited (see {@link RoutedSegment.edited}), discarding the edits: the segment
 * that ends at it or the one that starts at it.
 */
export function touchesEditedSegment(route: Route, id: ControlPointId): boolean {
  const index = route.controlPoints.findIndex((point) => point.id === id);
  if (index === -1) return false;
  return [route.segments[index - 1], route.segments[index]].some(
    (segment) => segment?.line != null && segment.edited === true,
  );
}

/**
 * Removes a control point, and its waypoint if it is one. The first or last point takes
 * its only segment with it, and that segment's waypoints, since the route no longer goes
 * there. A point in between joins its two segments into one, from the previous point to
 * the next, which needs routing and keeps the waypoints of both. The other segments keep
 * their lines.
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
  const before = segments[index - 1];
  const after = segments[index];
  // Both exist for a point in between; the check narrows them for the compiler.
  if (before === undefined || after === undefined) return route;
  const joined = pendingSegment([...segmentWaypoints(before), ...segmentWaypoints(after)]);
  return {
    controlPoints: remaining,
    segments: [...segments.slice(0, index - 1), joined, ...segments.slice(index + 1)],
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
    if (segment.line !== null || from === undefined || to === undefined) return [];
    return [{ from, to }];
  });
}

/**
 * How close, in metres, a point of a line must be to where a waypoint goes on that line for
 * the waypoint to go on that point, instead of on a new point.
 */
export const POINT_SNAP_METRES = 1;
