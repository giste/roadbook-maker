// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { GeoPoint } from './geo-point';

/** Makes {@link WaypointId} a branded type. It exists only for the compiler. */
declare const waypointIdBrand: unique symbol;

/**
 * The stable identifier of a {@link Waypoint}: a UUID. It is branded, so it cannot be mixed
 * up with a `ControlPointId` or other string ids.
 */
export type WaypointId = string & { readonly [waypointIdBrand]: true };

/**
 * Makes a {@link WaypointId} from a string. The core cannot generate UUIDs, so the editor
 * creates them, for example with `crypto.randomUUID()`.
 *
 * @param value - A UUID.
 */
export function waypointId(value: string): WaypointId {
  return value as WaypointId;
}

/**
 * A point of the route marked as a roadbook entry. It belongs to the route point it sits
 * on, and keeps its id when it moves with that point, so what is linked to it (its tulip,
 * its place in the roadbook) stays linked. Its distances are computed from the route, not
 * stored. The tulip and the notes come later.
 */
export interface Waypoint {
  readonly id: WaypointId;
  /**
   * Whether the user should check it again, for example because its point moved and its
   * tulip may no longer match the roads.
   */
  readonly needsReview: boolean;
  /**
   * Whether the route made it, not the user: the first and last control points are always
   * waypoints. An automatic waypoint goes away when its point is no longer an end.
   */
  readonly automatic: boolean;
}

/**
 * Makes a new waypoint, which needs no review yet.
 *
 * @param id - Its id, created by the editor.
 * @param options - `automatic` if the route makes it rather than the user (`false` if
 *   absent).
 */
export function createWaypoint(
  id: WaypointId,
  { automatic = false }: { automatic?: boolean } = {},
): Waypoint {
  return { id, needsReview: false, automatic };
}

/**
 * A copy of `waypoint` that the user should check again, for example because its point
 * moved.
 */
export function markForReview(waypoint: Waypoint): Waypoint {
  return { ...waypoint, needsReview: true };
}

/** A waypoint, with the position of the point it sits on. */
export interface PlacedWaypoint {
  readonly waypoint: Waypoint;
  readonly position: GeoPoint;
}
