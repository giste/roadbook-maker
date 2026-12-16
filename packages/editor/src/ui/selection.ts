// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  type ControlPointId,
  type GeoPoint,
  isSamePosition,
  type Route,
  type RoutePoint,
  routePointAt,
} from '@roadbook-maker/core';

/**
 * What the user has selected on the map, or `null` for nothing. `kind` says what it is, so
 * TypeScript narrows the rest from it:
 *
 * - `controlPoint`: a control point, by its id.
 * - `routePoint`: a calculated point, by its segment and its place in that segment's line.
 *   Calculated points have no ids, and those indexes change when the route does, so the
 *   selection also keeps the point's position: {@link selectedRoutePoint} checks it, and a
 *   point that is no longer there is not selected.
 */
export type Selection =
  | { readonly kind: 'controlPoint'; readonly id: ControlPointId }
  | {
      readonly kind: 'routePoint';
      readonly segment: number;
      readonly index: number;
      readonly position: GeoPoint;
    }
  | null;

/** The id of a calculated point on the map: its segment and its place in that line. */
export function routePointMapId(segment: number, index: number): string {
  return `${String(segment)}:${String(index)}`;
}

/**
 * The calculated point that `selection` names, if it is still in `route` at the position it
 * had when it was selected; `undefined` otherwise, or if no calculated point is selected.
 */
export function selectedRoutePoint(route: Route, selection: Selection): RoutePoint | undefined {
  if (selection?.kind !== 'routePoint') return undefined;
  const { segment, index, position } = selection;
  const point = routePointAt(route, { kind: 'calculated', segment, index });
  return point !== undefined && isSamePosition(point.position, position) ? point : undefined;
}
