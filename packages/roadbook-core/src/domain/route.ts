// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { ControlPoint, ControlPointId } from './control-point';
import { distanceInMetres } from './geo-distance';
import { nearestOnLine } from './geo-line';
import { type GeoPoint, isSamePosition } from './geo-point';
import type { RoutePoint } from './route-point';
import { createWaypoint, markForReview, type PlacedWaypoint, type WaypointId } from './waypoint';

/**
 * The line between two consecutive control points of a {@link Route}: routed, or waiting
 * for routing. Checking `geometry === null` tells which one it is.
 */
export type Segment = RoutedSegment | PendingSegment;

/** A segment with its line. */
export interface RoutedSegment {
  /**
   * The line from the first point to the second, as the router placed it on the roads. Its
   * first and last points meet the control points and never carry a waypoint: a waypoint
   * there belongs to the control point.
   */
  readonly geometry: readonly RoutePoint[];
  /**
   * Whether the user changed the line by hand: moved, inserted or deleted one of its points.
   * Routing it again discards those changes, so the editor asks first. It is not saved in
   * the roadbook file: an opened route has no edited segments.
   */
  readonly edited?: boolean;
}

/** A segment that needs routing, because one of its points changed. */
export interface PendingSegment {
  readonly geometry: null;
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

/**
 * Whether `index` is an inner point of `line`: neither its first nor its last point, which
 * meet the control points at the ends of its segment.
 */
export function isInnerIndex(line: readonly unknown[], index: number): boolean {
  return index > 0 && index < line.length - 1;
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
  return { geometry: null, keptWaypoints };
}

/**
 * The waypoints of a segment, in route order: those on the inner points of its line, or,
 * while it needs routing, those it kept from its old line. Not those of its control points.
 */
export function segmentWaypoints(segment: Segment): readonly PlacedWaypoint[] {
  if (segment.geometry === null) return segment.keptWaypoints;
  return segment.geometry
    .slice(1, -1)
    .flatMap(({ waypoint, position }) => (waypoint === undefined ? [] : [{ waypoint, position }]));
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
    (segment) => segment?.geometry != null && segment.edited === true,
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
    if (segment.geometry !== null || from === undefined || to === undefined) return [];
    return [{ from, to }];
  });
}

/** Tells whether two control points are the same point at the same position. */
function samePoint(a: ControlPoint | undefined, b: ControlPoint): boolean {
  return a?.id === b.id && isSamePosition(a.position, b.position);
}

/**
 * How close, in metres, a point of a new line must be to a kept waypoint's old position
 * for the waypoint to move onto it. The router builds lines from the same map data, so
 * where the road did not change the new line usually passes through the very same
 * positions; the tolerance only absorbs small differences.
 */
export const WAYPOINT_MATCH_METRES = 5;

/**
 * The index of the inner point of `points` nearest to `position`, within
 * {@link WAYPOINT_MATCH_METRES}, that is not a waypoint yet; `undefined` if there is none.
 */
function nearestFreeInnerPoint(
  points: readonly RoutePoint[],
  position: GeoPoint,
): number | undefined {
  let nearest: number | undefined;
  let nearestDistance = WAYPOINT_MATCH_METRES;
  // The ends are skipped: they meet the control points.
  for (let i = 1; i < points.length - 1; i++) {
    const point = points[i];
    if (point === undefined || point.waypoint !== undefined) continue;
    const distance = distanceInMetres(point.position, position);
    if (distance <= nearestDistance) {
      nearest = i;
      nearestDistance = distance;
    }
  }
  return nearest;
}

/**
 * How close, in metres, a point of a line must be to where a waypoint goes on that line for
 * the waypoint to go on that point, instead of on a new point.
 */
export const POINT_SNAP_METRES = 1;

/**
 * Moves each kept waypoint onto its nearest free inner point of `points`, in route order.
 *
 * @returns The waypoints with no point near enough, which are left for
 *   {@link insertKeptWaypoints}.
 */
function placeKeptWaypoints(
  points: RoutePoint[],
  kept: readonly PlacedWaypoint[],
): PlacedWaypoint[] {
  const unplaced: PlacedWaypoint[] = [];
  for (const placed of kept) {
    const index = nearestFreeInnerPoint(points, placed.position);
    const point = index === undefined ? undefined : points[index];
    if (index === undefined || point === undefined) unplaced.push(placed);
    else points[index] = { ...point, waypoint: placed.waypoint };
  }
  return unplaced;
}

/**
 * Inserts a new point for each waypoint of `unplaced` where the line passes within
 * {@link WAYPOINT_MATCH_METRES} of its old position: on a straight road the line may have no
 * point near it. A waypoint is dropped when the line passes further away, as its road is no
 * longer on the route, or when that place is an end of the line or a point that is
 * already a waypoint.
 */
function insertKeptWaypoints(
  points: readonly RoutePoint[],
  unplaced: readonly PlacedWaypoint[],
): readonly RoutePoint[] {
  let result = points;
  for (const { waypoint, position } of unplaced) {
    const nearest = nearestOnLine(
      result.map((point) => point.position),
      position,
    );
    if (nearest === undefined || nearest.distance > WAYPOINT_MATCH_METRES) continue;
    // A free inner point this near would already have the waypoint: any point here is an
    // end or a waypoint.
    const onPoint = [nearest.index, nearest.index + 1].some((i) => {
      const point = result[i];
      return (
        point !== undefined &&
        distanceInMetres(point.position, nearest.position) <= POINT_SNAP_METRES
      );
    });
    if (onPoint) continue;
    result = result.toSpliced(nearest.index + 1, 0, { position: nearest.position, waypoint });
  }
  return result;
}

/** Where the router suggests waypoints on a new line, and how to make their ids. */
export interface WaypointProposals {
  /** Indexes into the line, as the router gave them. */
  readonly indexes: readonly number[];
  /** Makes the id of each new waypoint. */
  readonly newId: () => WaypointId;
}

/**
 * Whether a waypoint is within {@link WAYPOINT_MATCH_METRES} of `position`: one on `points`
 * or one of `others`.
 */
function hasWaypointNear(
  points: readonly RoutePoint[],
  others: readonly GeoPoint[],
  position: GeoPoint,
): boolean {
  const waypoints = points.flatMap((point) =>
    point.waypoint === undefined ? [] : [point.position],
  );
  return [...waypoints, ...others].some(
    (other) => distanceInMetres(other, position) <= WAYPOINT_MATCH_METRES,
  );
}

/**
 * Puts a `proposed` waypoint on each suggested inner point of `points`, unless a waypoint is
 * already near: on the line, or at one of `others`, the positions of waypoints that are not
 * on the line's inner points. Suggestions that are not inner points are skipped.
 */
function addProposedWaypoints(
  points: RoutePoint[],
  others: readonly GeoPoint[],
  { indexes, newId }: WaypointProposals,
): void {
  for (const index of indexes) {
    const point = points[index];
    if (!isInnerIndex(points, index) || point === undefined || point.waypoint !== undefined) {
      continue;
    }
    if (hasWaypointNear(points, others, point.position)) continue;
    points[index] = { ...point, waypoint: createWaypoint(newId(), { status: 'proposed' }) };
  }
}

/**
 * Gives the segment between `ends.from` and `ends.to` its line. It applies only if that
 * segment still exists, still needs routing, and both points are still where they were
 * when the line was asked for, so an answer that arrives after the route changed is
 * ignored.
 *
 * The waypoints the segment kept move onto the new line, keeping their ids: each to the
 * nearest free inner point within {@link WAYPOINT_MATCH_METRES} of its old position. Each
 * suggested point gets a `proposed` waypoint, unless a waypoint is already that near. Then
 * a kept waypoint with no point near enough gets a new point where the line passes within
 * that distance; the others are dropped.
 *
 * @param ends - The control points the line was asked for, as {@link pendingSegments}
 *   gave them.
 * @param geometry - The line from `ends.from` to `ends.to`, as the router gave it.
 * @param proposals - Where the router suggests waypoints; none if absent.
 * @returns A new route, or `route` itself if the answer no longer applies.
 */
export function setSegmentGeometry(
  route: Route,
  ends: SegmentEnds,
  geometry: readonly GeoPoint[],
  proposals?: WaypointProposals,
): Route {
  const { controlPoints, segments } = route;
  const index = segments.findIndex(
    (segment, i) =>
      segment.geometry === null &&
      samePoint(controlPoints[i], ends.from) &&
      samePoint(controlPoints[i + 1], ends.to),
  );
  if (index === -1) return route;
  const segment = segments[index];
  // It exists and needs routing, as findIndex checked; this narrows it for the compiler.
  if (segment?.geometry !== null) return route;

  // A new array that nothing else sees yet, so changing it in place is safe.
  const points: RoutePoint[] = geometry.map((position) => ({ position }));
  const unplaced = placeKeptWaypoints(points, segment.keptWaypoints);
  if (proposals !== undefined) {
    // The control points as they are now: their waypoints may have changed since the line
    // was asked for. The proposals are added before any point is inserted, while the
    // router's indexes still match the line.
    const endWaypoints = [controlPoints[index], controlPoints[index + 1]].flatMap((point) =>
      point?.waypoint === undefined ? [] : [point.position],
    );
    const notInserted = unplaced.map((placed) => placed.position);
    addProposedWaypoints(points, [...endWaypoints, ...notInserted], proposals);
  }
  return replaceSegment(route, index, { geometry: insertKeptWaypoints(points, unplaced) });
}
