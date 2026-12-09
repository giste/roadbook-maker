// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { GeoPoint } from './geo-point';
import type { Waypoint } from './waypoint';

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
  /** The waypoint on this point, if it is one, such as the start or the finish. */
  readonly waypoint?: Waypoint;
}
