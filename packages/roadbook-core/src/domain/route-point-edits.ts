// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { ControlPoint } from './control-point';
import { distanceInMetres } from './geo-distance';
import { nearestOnLine } from './geo-line';
import type { GeoPoint } from './geo-point';
import { POINT_SNAP_METRES, type Route } from './route';
import type { RoutePointRef } from './route-waypoints';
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
 * @param segment - The index of the segment.
 * @param index - The index of the point in the segment's line.
 * @param position - The new position.
 * @returns A new route, or `route` itself if there is no such inner point. Only the touched
 *   segment is a new object.
 */
export function moveRoutePoint(
  route: Route,
  segment: number,
  index: number,
  position: GeoPoint,
): Route {
  const geometry = route.segments[segment]?.geometry;
  const point = geometry?.[index];
  if (geometry == null || point === undefined) return route;
  const isInner = index > 0 && index < geometry.length - 1;
  if (!isInner) return route;

  const { waypoint } = point;
  const moved =
    waypoint === undefined ? { position } : { position, waypoint: markForReview(waypoint) };
  return {
    ...route,
    segments: route.segments.map((s, i) =>
      i === segment ? { geometry: geometry.with(index, moved), edited: true } : s,
    ),
  };
}

/**
 * Deletes a calculated point of a routed segment's line, and its waypoint if it is one. The
 * line goes straight from the point before to the point after. The segment stays routed, now
 * `edited`, as with {@link moveRoutePoint}. The editor asks before deleting a point with a waypoint.
 *
 * Only inner points can be deleted: the ends of the line meet the control points, which are
 * removed with `removeControlPoint`.
 *
 * @param segment - The index of the segment.
 * @param index - The index of the point in the segment's line.
 * @returns A new route, or `route` itself if there is no such inner point. Only the touched
 *   segment is a new object.
 */
export function deleteRoutePoint(route: Route, segment: number, index: number): Route {
  const geometry = route.segments[segment]?.geometry;
  if (geometry == null) return route;
  const isInner = index > 0 && index < geometry.length - 1;
  if (!isInner) return route;

  return {
    ...route,
    segments: route.segments.map((s, i) =>
      i === segment ? { geometry: geometry.toSpliced(index, 1), edited: true } : s,
    ),
  };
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
  const geometry = route.segments[segment]?.geometry;
  if (geometry == null) return undefined;
  const nearest = nearestOnLine(
    geometry.map((point) => point.position),
    position,
  );
  if (nearest === undefined) return undefined;

  // The place is on the stretch from point `index` to the next one: if one of them is that
  // close, it is the point.
  const { index } = nearest;
  const snapped = [index, index + 1].find((i) => {
    const point = geometry[i];
    return (
      point !== undefined && distanceInMetres(point.position, nearest.position) <= POINT_SNAP_METRES
    );
  });
  if (snapped !== undefined) return { route, at: pointRef(route, segment, snapped) };

  return {
    route: {
      ...route,
      segments: route.segments.map((s, i) =>
        i === segment
          ? {
              geometry: geometry.toSpliced(index + 1, 0, { position: nearest.position }),
              edited: true,
            }
          : s,
      ),
    },
    at: { kind: 'calculated', segment, index: index + 1 },
  };
}

/**
 * The reference to the point at `index` of a routed segment's line: its ends are the control
 * points of the segment.
 */
function pointRef(route: Route, segment: number, index: number): RoutePointRef {
  const last = (route.segments[segment]?.geometry?.length ?? 0) - 1;
  // Segment `segment` starts at control point `segment` and ends at the next one.
  let controlPoint: ControlPoint | undefined;
  if (index === 0) controlPoint = route.controlPoints[segment];
  else if (index === last) controlPoint = route.controlPoints[segment + 1];
  return controlPoint === undefined
    ? { kind: 'calculated', segment, index }
    : { kind: 'controlPoint', id: controlPoint.id };
}
