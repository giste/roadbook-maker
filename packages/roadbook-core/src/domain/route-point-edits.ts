// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { GeoPoint } from './geo-point';
import type { Route } from './route';
import { markForReview } from './waypoint';

/**
 * Moves a calculated point of a routed segment's line, for example to follow a roundabout
 * the road data lacks. The segment stays routed: its line keeps the change until one of its
 * control points moves and it is routed again. If the point is a waypoint, the waypoint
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
      i === segment ? { geometry: geometry.with(index, moved) } : s,
    ),
  };
}

/**
 * Deletes a calculated point of a routed segment's line, and its waypoint if it is one. The
 * line goes straight from the point before to the point after. The segment stays routed, as
 * with {@link moveRoutePoint}. The editor asks before deleting a point with a waypoint.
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
      i === segment ? { geometry: geometry.toSpliced(index, 1) } : s,
    ),
  };
}
