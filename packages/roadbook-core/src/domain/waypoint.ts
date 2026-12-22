// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { defaultTulip } from './default-tulip';
import type { GeoPoint } from './geo-point';
import type { Tulip } from './tulip';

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
 * Where a waypoint stands with the user:
 * - `proposed`: the route suggested it, for example at a turn; the user has not accepted it.
 * - `confirmed`: the user made it or accepted it.
 * - `needsReview`: the user should check it again, for example because its point moved and
 *   its tulip may no longer match the roads.
 */
export type WaypointStatus = 'proposed' | 'confirmed' | 'needsReview';

/**
 * A point of the route marked as a roadbook entry. It belongs to the route point it sits
 * on, and keeps its id when it moves with that point, so what is linked to it (its tulip,
 * its place in the roadbook) stays linked. Its distances are computed from the route, not
 * stored. The notes come later.
 */
export interface Waypoint {
  readonly id: WaypointId;
  readonly status: WaypointStatus;
  /**
   * Whether the route made it, not the user: the first and last control points are always
   * waypoints. An automatic waypoint goes away when its point is no longer an end.
   */
  readonly automatic: boolean;
  /**
   * The tulip the user drew. Absent until they edit it: the roadbook then shows the default
   * tulip, made from the turn (see {@link tulipOf}).
   */
  readonly tulip?: Tulip;
}

/**
 * Makes a new waypoint.
 *
 * @param id - Its id, created by the editor.
 * @param options - `automatic` if the route makes it rather than the user (`false` if
 *   absent); its `status` (`confirmed` if absent).
 */
export function createWaypoint(
  id: WaypointId,
  {
    automatic = false,
    status = 'confirmed',
  }: { automatic?: boolean; status?: WaypointStatus } = {},
): Waypoint {
  return { id, status, automatic };
}

/**
 * A copy of `waypoint` with the status `needsReview`: the user should check it again, for
 * example because its point moved.
 */
export function markForReview(waypoint: Waypoint): Waypoint {
  return { ...waypoint, status: 'needsReview' };
}

/**
 * The tulip to show for `waypoint`: the one the user drew, or the default tulip made from
 * the turn while they have not drawn one.
 *
 * @param turn - The turn at the waypoint, in degrees, as `defaultTulip` takes it.
 */
export function tulipOf(waypoint: Waypoint, turn: number): Tulip {
  return waypoint.tulip ?? defaultTulip(turn);
}

/** A waypoint, with the position of the point it sits on. */
export interface PlacedWaypoint {
  readonly waypoint: Waypoint;
  readonly position: GeoPoint;
}
