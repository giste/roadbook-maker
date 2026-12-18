// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { arrowHead } from './road-ends';

/** Checks each coordinate of `actual` is close to the one in `expected`. */
function expectCloseTo(actual: number[], expected: number[]) {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((value, i) => {
    expect(value).toBeCloseTo(expected[i] ?? Number.NaN);
  });
}

// The height of the arrow head: 20 × cos 30°.
const HEIGHT = 17.3205;

describe('arrowHead', () => {
  it('points up at the end of a road going up, with its base centred on the end', () => {
    expectCloseTo(arrowHead([100, 85, 100, 25]), [100, 25 - HEIGHT, 110, 25, 90, 25]);
  });

  it('points right at the end of a road going right', () => {
    expectCloseTo(arrowHead([100, 85, 160, 85]), [160 + HEIGHT, 85, 160, 95, 160, 75]);
  });

  it('follows the last stretch of a road with handles', () => {
    // Up to a handle, then right: the arrow points right.
    expectCloseTo(arrowHead([100, 85, 100, 45, 140, 45]), [140 + HEIGHT, 45, 140, 55, 140, 35]);
  });
});
