// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { GeoPoint } from './geo-point';

/** Makes {@link ControlPointId} a branded type. It exists only for the compiler. */
declare const controlPointIdBrand: unique symbol;

/**
 * The stable identifier of a {@link ControlPoint}: a UUID. It is branded, so it cannot be
 * mixed up with other string ids.
 */
export type ControlPointId = string & { readonly [controlPointIdBrand]: true };

/**
 * Makes a {@link ControlPointId} from a string. The core cannot generate UUIDs (it has no
 * browser or Node APIs), so the editor creates them, for example with `crypto.randomUUID()`.
 *
 * @param value - A UUID.
 */
export function controlPointId(value: string): ControlPointId {
  return value as ControlPointId;
}

/** A point placed by the user that the route must go through. */
export interface ControlPoint {
  readonly id: ControlPointId;
  /** Where the user placed it. */
  readonly position: GeoPoint;
}

// The functions below take the control points of a route, in the order the route visits
// them, as a `readonly` array: they never change it, and return a new one.

/**
 * Adds a control point at the end of the route.
 *
 * @returns A new list; `points` is not changed.
 */
export function addControlPoint(
  points: readonly ControlPoint[],
  point: ControlPoint,
): readonly ControlPoint[] {
  return [...points, point];
}

/**
 * Moves a control point to a new position, keeping its id and its place in the order.
 *
 * @returns A new list; `points` is not changed. If no point has `id`, the new list is equal
 *   to `points`.
 */
export function moveControlPoint(
  points: readonly ControlPoint[],
  id: ControlPointId,
  position: GeoPoint,
): readonly ControlPoint[] {
  return points.map((point) => (point.id === id ? { ...point, position } : point));
}

/**
 * Removes a control point.
 *
 * @returns A new list; `points` is not changed. If no point has `id`, the new list is equal
 *   to `points`.
 */
export function removeControlPoint(
  points: readonly ControlPoint[],
  id: ControlPointId,
): readonly ControlPoint[] {
  return points.filter((point) => point.id !== id);
}
