// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { nearestOnLine } from './geo-line';
import { type GeoPoint, geoPoint } from './geo-point';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

/** About 1.1 km of road going north, then about 1.1 km going east. */
const LINE = [at(-3.7, 40.4), at(-3.7, 40.41), at(-3.69, 40.41)];

describe('nearestOnLine', () => {
  it('finds the place between two points, with the stretch it is on', () => {
    // 0.0001 degrees of longitude east of the first stretch: about 8.5 m at this latitude.
    const nearest = nearestOnLine(LINE, at(-3.6999, 40.405));

    expect(nearest?.index).toBe(0);
    expect(nearest?.position.lon).toBeCloseTo(-3.7, 6);
    expect(nearest?.position.lat).toBeCloseTo(40.405, 6);
    expect(nearest?.distance).toBeCloseTo(8.5, 0);
  });

  it('finds the place on the second stretch', () => {
    const nearest = nearestOnLine(LINE, at(-3.695, 40.4101));

    expect(nearest?.index).toBe(1);
    expect(nearest?.position.lat).toBeCloseTo(40.41, 6);
  });

  it('finds a position on the line at no distance', () => {
    expect(nearestOnLine(LINE, at(-3.7, 40.405))?.distance).toBeCloseTo(0, 3);
  });

  it('finds the end of the line for a position beyond it', () => {
    const nearest = nearestOnLine(LINE, at(-3.6, 40.41));

    expect(nearest?.position).toEqual(at(-3.69, 40.41));
  });

  it('finds nothing on a line with fewer than two points', () => {
    expect(nearestOnLine([at(-3.7, 40.4)], at(-3.7, 40.4))).toBeUndefined();
    expect(nearestOnLine([], at(-3.7, 40.4))).toBeUndefined();
  });
});
