// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { bearing } from '@turf/bearing';

import type { GeoPoint } from './geo-point';

/**
 * The turn at `current`, coming from `previous` and leaving to `next`: the angle of the way
 * out relative to the way in, in degrees, above -180 and up to 180. 0 is straight on, 90 a
 * right angle to the right, -90 one to the left, and 180 a U-turn.
 *
 * A point at the same position as `current` gives no direction, so the turn is then 0:
 * going straight on is the only answer that does not invent a turn.
 */
export function turnInDegrees(previous: GeoPoint, current: GeoPoint, next: GeoPoint): number {
  if (isSamePosition(previous, current) || isSamePosition(current, next)) return 0;
  const turn = bearingInDegrees(current, next) - bearingInDegrees(previous, current);
  // Each bearing is between -180 and 180, so their difference can be up to a full turn off.
  if (turn > 180) return turn - 360;
  if (turn <= -180) return turn + 360;
  return turn;
}

/**
 * The compass direction from one point to another, in degrees clockwise from north, between
 * -180 and 180. Turf takes `[lon, lat]` positions, so the points are converted here.
 */
function bearingInDegrees(from: GeoPoint, to: GeoPoint): number {
  return bearing([from.lon, from.lat], [to.lon, to.lat]);
}

/** Whether two points are at the same longitude and latitude. */
export function isSamePosition(a: GeoPoint, b: GeoPoint): boolean {
  return a.lon === b.lon && a.lat === b.lat;
}
