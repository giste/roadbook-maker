// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { type GeoPoint, geoPoint } from './geo-point';
import { turnInDegrees } from './geo-turn';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

// On the equator, the bearings between these points are exactly the cardinal directions.
const CENTER = at(0, 0);
const NORTH = at(0, 0.001);
const EAST = at(0.001, 0);
const SOUTH = at(0, -0.001);
const WEST = at(-0.001, 0);

describe('turnInDegrees', () => {
  it.each([
    ['straight on', EAST, 0],
    ['a right angle to the right', SOUTH, 90],
    ['a right angle to the left', NORTH, -90],
    ['a U-turn', WEST, 180],
    ['a slight right', at(0.001, -0.001), 45],
    ['a sharp left', at(-0.001, 0.001), -135],
  ])('arriving heading east, measures %s', (_name, next, expected) => {
    expect(turnInDegrees(WEST, CENTER, next)).toBeCloseTo(expected, 3);
  });

  it.each([
    // Heading south-west and then north-west: the bearings go from -135 to -45.
    ['right', at(0.001, 0.001), at(-0.001, 0.001), 90],
    // Heading south-east and then south-west: the bearings go from 135 to -135.
    ['right across south', at(-0.001, 0.001), at(-0.001, -0.001), 90],
    // Heading south-west and then south-east: the bearings go from -135 to 135.
    ['left across south', at(0.001, 0.001), at(0.001, -0.001), -90],
  ])('takes the short way round: %s', (_name, previous, next, expected) => {
    expect(turnInDegrees(previous, CENTER, next)).toBeCloseTo(expected, 3);
  });

  it('is straight on when the previous point is at the same position', () => {
    expect(turnInDegrees(CENTER, CENTER, NORTH)).toBe(0);
  });

  it('is straight on when the next point is at the same position', () => {
    expect(turnInDegrees(WEST, CENTER, CENTER)).toBe(0);
  });
});
