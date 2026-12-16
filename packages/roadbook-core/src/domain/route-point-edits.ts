// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { distanceInMetres } from './geo-distance';
import { nearestOnLine } from './geo-line';
import type { GeoPoint } from './geo-point';
import { POINT_SNAP_METRES, positionsAlong, replaceSegment, type Route } from './route';
import { linePointAt, type RoutePointRef } from './route-waypoints';
import { markForReview } from './waypoint';

/**
 * Moves a calculated point of a routed segment's line, for example to follow a roundabout
 * the road data lacks. The segment stays routed, now `edited`: its line keeps the change
 * until one of its control points moves and it is routed again. If the point is a waypoint, the waypoint
 * moves with it and needs review, since its tulip may no longer match the roads.
 *
 * Only inner points can move: the ends of the line meet the control points, which move with
 * `moveControlPoint`.
 *
 * @param at - The point.
 * @param position - The new position.
 * @returns A new route, or `route` itself if there is no such inner point. Only the touched
 *   segment is a new object.
 */
export function moveRoutePoint(route: Route, at: RoutePointRef, position: GeoPoint): Route {
  const linePoint = linePointAt(route, at);
  if (linePoint === undefined) return route;
  const { segment, line, index, point } = linePoint;

  const { waypoint } = point;
  const moved =
    waypoint === undefined ? { position } : { position, waypoint: markForReview(waypoint) };
  return replaceSegment(route, segment, {
    line: { ...line, inner: line.inner.with(index, moved) },
    edited: true,
  });
}

/**
 * Deletes a calculated point of a routed segment's line, and its waypoint if it is one. The
 * line goes straight from the point before to the point after. The segment stays routed, now
 * `edited`, as with {@link moveRoutePoint}. The editor asks before deleting a point with a waypoint.
 *
 * Only inner points can be deleted: the ends of the line meet the control points, which are
 * removed with `removeControlPoint`.
 *
 * @param at - The point.
 * @returns A new route, or `route` itself if there is no such inner point. Only the touched
 *   segment is a new object.
 */
export function deleteRoutePoint(route: Route, at: RoutePointRef): Route {
  const linePoint = linePointAt(route, at);
  if (linePoint === undefined) return route;
  const { segment, line, index } = linePoint;
  return replaceSegment(route, segment, {
    line: { ...line, inner: line.inner.toSpliced(index, 1) },
    edited: true,
  });
}

/** A route after {@link insertRoutePoint}, and the point the user pointed at. */
export interface InsertedRoutePoint {
  readonly route: Route;
  /** The new point, or the existing one that was near enough. */
  readonly at: RoutePointRef;
}

/**
 * Inserts a calculated point on a routed segment's line, where the user pointed, for example
 * to drag it then to a roundabout the road data lacks. `position` is projected onto the
 * line, so the line keeps its shape; the segment is now `edited`. If a point of the line is within
 * {@link POINT_SNAP_METRES} of that place, no point is inserted and that point is given
 * instead: a control point when it is an end of the line.
 *
 * @param segment - The index of the segment.
 * @param position - Where the user pointed, such as a double-click near the line.
 * @returns The route and the point, or `undefined` if there is no such routed segment.
 *   Only the touched segment is a new object; the route is `route` itself if no point was
 *   inserted.
 */
export function insertRoutePoint(
  route: Route,
  segment: number,
  position: GeoPoint,
): InsertedRoutePoint | undefined {
  const line = route.segments[segment]?.line;
  if (line == null) return undefined;
  const positions = positionsAlong(line);
  const nearest = nearestOnLine(positions, position);
  if (nearest === undefined) return undefined;

  // The place is on the stretch from point `index` of the whole line to the next one: if one
  // of them is that close, it is the point.
  const { index } = nearest;
  const snapped = [index, index + 1].find((i) => {
    const point = positions[i];
    return point !== undefined && distanceInMetres(point, nearest.position) <= POINT_SNAP_METRES;
  });
  if (snapped !== undefined) {
    const at = pointRef(route, segment, snapped);
    return at === undefined ? undefined : { route, at };
  }

  // The whole line starts with `start`, so the new point is inner point `index`.
  const inserted = replaceSegment(route, segment, {
    line: { ...line, inner: line.inner.toSpliced(index, 0, { position: nearest.position }) },
    edited: true,
  });
  const at = pointRef(inserted, segment, index + 1);
  return at === undefined ? undefined : { route: inserted, at };
}

/**
 * The reference to the point at `index` of a routed segment's whole line, ends included. Its
 * ends are the control points of the segment: the first one, at offset 0, and the next one,
 * also at offset 0. `undefined` if the segment does not exist.
 */
function pointRef(route: Route, segment: number, index: number): RoutePointRef | undefined {
  const last = (route.segments[segment]?.line?.inner.length ?? -1) + 1;
  // Segment `segment` starts at control point `segment` and ends at the next one.
  const controlPoint = route.controlPoints[index === last ? segment + 1 : segment];
  if (controlPoint === undefined) return undefined;
  return { control: controlPoint.id, offset: index === last ? 0 : index };
}
