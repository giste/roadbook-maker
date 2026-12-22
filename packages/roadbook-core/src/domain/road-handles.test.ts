// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { defaultTulip } from './default-tulip';
import { addHandle, removeHandle } from './road-handles';
import type { Road, Tulip } from './tulip';

/** A road to the left, 60 units long. */
const LEFT: Road = { end: { x: -60, y: 0 }, type: 'track', handles: [] };

const TULIP: Tulip = { ...defaultTulip(0), roads: [LEFT] };

describe('addHandle', () => {
  it('adds a handle in the middle of a straight road', () => {
    const after = addHandle(TULIP, { kind: 'road', index: 0 });

    expect(after.roads[0]?.handles).toEqual([{ x: -30, y: 0 }]);
  });

  it('adds it in the middle of the longest stretch, in its place among the handles', () => {
    // Stretches: junction → (-10, 0), 10 long; → (-10, -50), 50 long; → (-20, -50), 10 long.
    const road: Road = {
      end: { x: -20, y: -50 },
      type: 'track',
      handles: [
        { x: -10, y: 0 },
        { x: -10, y: -50 },
      ],
    };

    const after = addHandle({ ...TULIP, roads: [road] }, { kind: 'road', index: 0 });

    expect(after.roads[0]?.handles).toEqual([
      { x: -10, y: 0 },
      { x: -10, y: -25 },
      { x: -10, y: -50 },
    ]);
  });

  it('measures from the start of a road that does not start at the junction', () => {
    const road: Road = { ...LEFT, start: { x: -20, y: 0 } };

    const after = addHandle({ ...TULIP, roads: [road] }, { kind: 'road', index: 0 });

    expect(after.roads[0]?.handles).toEqual([{ x: -40, y: 0 }]);
  });

  it('uses the first of two stretches equally long', () => {
    const road: Road = { ...LEFT, end: { x: -60, y: -60 }, handles: [{ x: -60, y: 0 }] };

    const after = addHandle({ ...TULIP, roads: [road] }, { kind: 'road', index: 0 });

    expect(after.roads[0]?.handles).toEqual([
      { x: -30, y: 0 },
      { x: -60, y: 0 },
    ]);
  });

  it('puts the handle in whole canvas units', () => {
    const road: Road = { ...LEFT, end: { x: -61, y: 3 } };

    const after = addHandle({ ...TULIP, roads: [road] }, { kind: 'road', index: 0 });

    // The middle is at (-30.5, 1.5).
    expect(after.roads[0]?.handles).toEqual([{ x: -30, y: 2 }]);
  });

  it('adds a handle to the way out, keeping the other roads', () => {
    const after = addHandle(TULIP, { kind: 'roadOut' });

    expect(after.track.roadOut.handles).toHaveLength(1);
    expect(after.track.roadIn).toBe(TULIP.track.roadIn);
    expect(after.roads).toEqual(TULIP.roads);
  });

  it('changes no road when there is none at the index', () => {
    expect(addHandle(TULIP, { kind: 'road', index: 3 })).toEqual(TULIP);
  });
});

describe('removeHandle', () => {
  const road: Road = {
    ...LEFT,
    handles: [
      { x: -20, y: 0 },
      { x: -40, y: -10 },
    ],
  };
  const tulip: Tulip = { ...TULIP, roads: [road] };

  it('removes the handle at the index, keeping the others', () => {
    const after = removeHandle(tulip, { kind: 'road', index: 0 }, 0);

    expect(after.roads[0]?.handles).toEqual([{ x: -40, y: -10 }]);
    expect(after.roads[0]?.end).toEqual(road.end);
  });

  it('removes a handle of the way out', () => {
    const withHandle = addHandle(tulip, { kind: 'roadOut' });

    const after = removeHandle(withHandle, { kind: 'roadOut' }, 0);

    expect(after.track.roadOut.handles).toEqual([]);
  });

  it('changes nothing when there is no handle or no road at the index', () => {
    expect(removeHandle(tulip, { kind: 'road', index: 0 }, 5)).toEqual(tulip);
    expect(removeHandle(tulip, { kind: 'road', index: 3 }, 0)).toEqual(tulip);
  });
});
