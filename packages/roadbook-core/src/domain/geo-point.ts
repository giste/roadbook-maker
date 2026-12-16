// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { err, ok, type Result } from '../result';

/**
 * Makes {@link GeoPoint} a branded type. It exists only for the compiler: no value has it,
 * so a plain `{ lon, lat }` object is not a `GeoPoint` until {@link geoPoint} checks it.
 */
declare const geoPointBrand: unique symbol;

/**
 * A valid position on Earth, in degrees (WGS 84, as GPS and web maps use).
 *
 * Its fields have names, so longitude and latitude cannot be swapped by mistake. It can
 * only be created with {@link geoPoint}, so every `GeoPoint` is within range.
 */
export type GeoPoint = {
  /** Longitude in degrees, from -180 (west) to 180 (east). */
  readonly lon: number;
  /** Latitude in degrees, from -90 (south) to 90 (north). */
  readonly lat: number;
} & { readonly [geoPointBrand]: true };

/** Why a {@link GeoPoint} could not be created. `NaN` and infinities are out of range. */
export type GeoPointError =
  { readonly kind: 'longitudeOutOfRange' } | { readonly kind: 'latitudeOutOfRange' };

/**
 * Creates a {@link GeoPoint}, checking that both values are within range.
 *
 * @param position - Longitude and latitude in degrees. Named fields, so the order of the
 *   arguments cannot be mixed up.
 * @returns The point, or which value is out of range. Longitude is checked first. The
 *   bounds are inclusive: -180, 180, -90 and 90 are valid.
 */
export function geoPoint(position: {
  readonly lon: number;
  readonly lat: number;
}): Result<GeoPoint, GeoPointError> {
  const { lon, lat } = position;
  // `x >= min && x <= max` is false for NaN, so NaN is out of range too.
  if (!(lon >= -180 && lon <= 180)) return err({ kind: 'longitudeOutOfRange' });
  if (!(lat >= -90 && lat <= 90)) return err({ kind: 'latitudeOutOfRange' });
  // The only place that adds the brand, right after checking the values.
  return ok({ lon, lat } as GeoPoint);
}

/**
 * Whether two points are at exactly the same longitude and latitude. Only the values are
 * compared, not the objects, so two copies of a point are the same position.
 */
export function isSamePosition(a: GeoPoint, b: GeoPoint): boolean {
  return a.lon === b.lon && a.lat === b.lat;
}
