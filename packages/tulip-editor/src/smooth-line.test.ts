// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { smoothLine } from './smooth-line';

/** The points of a flat list, as [x, y] pairs. */
function pairs(flat: readonly number[]): number[][] {
  const result: number[][] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) result.push([flat[i] ?? NaN, flat[i + 1] ?? NaN]);
  return result;
}

/** Whether `point` is in `line`, to within a thousandth. */
function passesThrough(line: number[][], [x = NaN, y = NaN]: number[]): boolean {
  return line.some(([px = NaN, py = NaN]) => Math.abs(px - x) < 1e-3 && Math.abs(py - y) < 1e-3);
}

/** The direction, in radians, from `a` to `b`. */
function direction([ax = 0, ay = 0]: number[], [bx = 0, by = 0]: number[]): number {
  return Math.atan2(by - ay, bx - ax);
}

describe('smoothLine', () => {
  it('keeps a road of two points straight', () => {
    expect(smoothLine([100, 85, 40, 85])).toEqual([100, 85, 40, 85]);
  });

  it('passes through every point, starting and ending where the road does', () => {
    const points = [100, 85, 60, 60, 60, 20, 100, 10];

    const line = pairs(smoothLine(points));

    expect(line[0]).toEqual([100, 85]);
    expect(line.at(-1)).toEqual([100, 10]);
    for (const point of pairs(points)) expect(passesThrough(line, point)).toBe(true);
  });

  it('draws each segment with many points close together', () => {
    // Two segments of 12 points each, after the start.
    expect(pairs(smoothLine([0, 0, 50, 0, 50, 50]))).toHaveLength(25);
  });

  it('bends a first segment as a quadratic curve towards the point after the next', () => {
    // From (0, 0) through (50, 0) to (50, 50). The first segment's control point is
    // (50, 0) - ((50, 50) - (0, 0)) × 0.2 = (40, -10): halfway, the curve is at
    // (0 + 2 × 40 + 50) / 4, (0 + 2 × -10 + 0) / 4 = (32.5, -5).
    const line = pairs(smoothLine([0, 0, 50, 0, 50, 50]));

    expect(line[6]?.[0]).toBeCloseTo(32.5);
    expect(line[6]?.[1]).toBeCloseTo(-5);
  });

  it('has no corners: through a middle point it turns far less than straight segments would', () => {
    // Straight segments through (50, 0) would turn 90° there. Between two short pieces of the
    // smooth line it only turns as much as the curve bends over them.
    const line = pairs(smoothLine([0, 0, 50, 0, 50, 50, 100, 50]));
    // The second point, (50, 0), is the end of the first segment: 12 points after the start.
    const at = 12;
    const before = direction(line[at - 1] ?? [], line[at] ?? []);
    const after = direction(line[at] ?? [], line[at + 1] ?? []);

    expect(line[at]).toEqual([50, 0]);
    expect(Math.abs(after - before)).toBeLessThan(Math.PI / 2 / 4);
  });
});
