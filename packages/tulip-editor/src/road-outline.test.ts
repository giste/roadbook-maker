// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { roadOutline } from './road-outline';

/** The corners of a flat list, as [x, y] pairs, rounded to hundredths to compare them. */
function corners(flat: readonly number[]): number[][] {
  const result: number[][] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    result.push([flat[i] ?? NaN, flat[i + 1] ?? NaN].map((n) => Math.round(n * 100) / 100 || 0));
  }
  return result;
}

describe('roadOutline', () => {
  it('outlines a straight road as a rectangle: its left side, its end, its right side', () => {
    // From (0, 0) to the right; y grows downwards, so its left is up.
    expect(corners(roadOutline([0, 0, 10, 0], 6))).toEqual([
      [0, -3],
      [10, -3],
      [10, 3],
      [0, 3],
    ]);
  });

  it('meets both sides of a corner at a sharp point', () => {
    // Right, then down: a right turn. The outer side is on the left.
    expect(corners(roadOutline([0, 0, 10, 0, 10, 10], 6))).toEqual([
      [0, -3],
      [13, -3],
      [13, 10],
      [7, 10],
      [7, 3],
      [0, 3],
    ]);
  });

  it('cuts a corner flat when it is too sharp', () => {
    // Right, then back left almost on itself: the sharp point would be far away.
    const outline = corners(roadOutline([0, 0, 10, 0, 0, 1], 6));

    // Two points at the corner on each side, instead of one: eight corners in all.
    expect(outline).toHaveLength(8);
    expect(Math.max(...outline.map(([x]) => x ?? 0))).toBeLessThan(14);
  });

  it('counts points repeated one after another once', () => {
    expect(roadOutline([0, 0, 0, 0, 10, 0, 10, 0], 6)).toEqual(roadOutline([0, 0, 10, 0], 6));
  });

  it('is empty with fewer than two different points', () => {
    expect(roadOutline([], 6)).toEqual([]);
    expect(roadOutline([5, 5], 6)).toEqual([]);
    expect(roadOutline([5, 5, 5, 5], 6)).toEqual([]);
  });
});
