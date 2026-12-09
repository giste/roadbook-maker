// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { distanceInMetres } from './geo-distance';
import { type GeoPoint, geoPoint } from './geo-point';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

describe('distanceInMetres', () => {
  it('is zero for the same point', () => {
    expect(distanceInMetres(at(-3.7, 40.4), at(-3.7, 40.4))).toBe(0);
  });

  it('measures a degree of latitude as about 111 km', () => {
    expect(distanceInMetres(at(0, 40), at(0, 41))).toBeCloseTo(111_195, -1);
  });

  it('measures a few metres', () => {
    // 0.00005 degrees of latitude is about 5.6 m.
    expect(distanceInMetres(at(-3.7, 40.4), at(-3.7, 40.40005))).toBeCloseTo(5.56, 1);
  });

  it('does not mix up longitude and latitude', () => {
    // At latitude 60, a degree of longitude is half a degree of latitude.
    const alongLongitude = distanceInMetres(at(0, 60), at(1, 60));
    const alongLatitude = distanceInMetres(at(0, 60), at(0, 61));

    expect(alongLongitude / alongLatitude).toBeCloseTo(0.5, 2);
  });
});
