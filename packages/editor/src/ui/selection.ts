// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  type GeoPoint,
  isSamePosition,
  type Route,
  type RoutePoint,
  routePointAt,
  type RoutePointRef,
} from '@roadbook-maker/core';

/** A point of the route, by its reference, and where it was when it was selected. */
export interface SelectedPoint {
  readonly at: RoutePointRef;
  readonly position: GeoPoint;
}

/**
 * What the user has selected on the map: a point, or `null` for nothing.
 *
 * A control point is found by its id wherever it is now. A calculated point has no id: its
 * reference holds indexes, which change when the route does, so it is selected only while it
 * is still at that position (see {@link isSelected}).
 */
export type Selection = SelectedPoint | null;

/** The id of a calculated point on the map: its control point's id and its offset. */
export function routePointMapId(at: RoutePointRef): string {
  return `${at.control}:${String(at.offset)}`;
}

/**
 * Whether `selection` is the point `at`, which is now at `position`. A calculated point must
 * also be where it was when it was selected: its indexes may now name another point.
 */
export function isSelected(selection: Selection, at: RoutePointRef, position: GeoPoint): boolean {
  if (selection === null) return false;
  const selected = selection.at;
  if (selected.control !== at.control || selected.offset !== at.offset) return false;
  return at.offset === 0 || isSamePosition(selection.position, position);
}

/**
 * The point that `selection` names, if it is still in `route` (see {@link isSelected});
 * `undefined` otherwise, or if nothing is selected.
 */
export function selectedPoint(route: Route, selection: Selection): RoutePoint | undefined {
  if (selection === null) return undefined;
  const point = routePointAt(route, selection.at);
  return point !== undefined && isSelected(selection, selection.at, point.position)
    ? point
    : undefined;
}
