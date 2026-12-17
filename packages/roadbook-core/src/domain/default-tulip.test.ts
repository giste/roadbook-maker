// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { defaultTulip } from './default-tulip';

describe('defaultTulip', () => {
  it('draws the way in from the bottom as a straight track', () => {
    expect(defaultTulip(0).track.roadIn).toEqual({
      end: { x: 0, y: 35 },
      type: 'track',
      handles: [],
    });
  });

  it('has no other roads', () => {
    expect(defaultTulip(0).roads).toEqual([]);
  });

  it.each([
    ['straight on', 0, 0, -60],
    ['a right angle to the right', 90, 60, 0],
    ['a right angle to the left', -90, -60, 0],
    ['a slight right', 45, 42.43, -42.43],
  ])('draws the way out of %s 60 units long', (_name, turn, x, y) => {
    const { roadOut } = defaultTulip(turn).track;

    expect(roadOut.start).toBeUndefined();
    expect(roadOut.end.x).toBeCloseTo(x);
    expect(roadOut.end.y).toBeCloseTo(y);
    expect(roadOut.type).toBe('track');
    expect(roadOut.handles).toEqual([]);
  });

  // Below the junction there are only 25 units of room before the exit limits.
  it.each([
    ['a U-turn', 180, 0, 25],
    ['a sharp left', -135, -25, 25],
    ['a sharp right', 120, 43.3, 25],
  ])('draws the way out of %s shorter, up to the exit limits', (_name, turn, x, y) => {
    const { roadOut } = defaultTulip(turn).track;

    expect(roadOut.start).toBeUndefined();
    expect(roadOut.end.x).toBeCloseTo(x);
    expect(roadOut.end.y).toBeCloseTo(y);
    expect(roadOut.type).toBe('track');
    expect(roadOut.handles).toEqual([]);
  });
});
