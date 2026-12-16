// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { ControlPoint } from './control-point';
import { distanceInMetres } from './geo-distance';
import { nearestOnLine } from './geo-line';
import { type GeoPoint, isSamePosition } from './geo-point';
import {
  isInnerIndex,
  POINT_SNAP_METRES,
  replaceSegment,
  type Route,
  type SegmentEnds,
} from './route';
import type { RoutePoint } from './route-point';
import { createWaypoint, type PlacedWaypoint, type WaypointId } from './waypoint';

/*
 * Giving a segment the line the router calculated for it: the kept waypoints move onto the
 * new line, and the router's suggestions become proposed waypoints.
 */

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
