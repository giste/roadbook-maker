// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { defaultTulip } from './default-tulip';
import { removeRoad, type Road, setRoadType, type Tulip, wholeCanvasPoint } from './tulip';

const LEFT: Road = { end: { x: -60, y: 0 }, type: 'track', handles: [] };
const RIGHT: Road = {
  start: { x: 10, y: 10 },
  end: { x: 60, y: 0 },
  type: 'tarmacRoad',
  handles: [],
};
const TULIP: Tulip = { ...defaultTulip(0), roads: [LEFT, RIGHT] };

describe('removeRoad', () => {
  it('removes the road at the index, and the next ones move down', () => {
    expect(removeRoad(TULIP, 0).roads).toEqual([RIGHT]);
  });

  it('keeps the track and the other roads', () => {
    const after = removeRoad(TULIP, 1);

    expect(after.track).toBe(TULIP.track);
    expect(after.roads).toEqual([LEFT]);
    expect(after.roads[0]).toBe(LEFT);
  });

  it('does not change the tulip it is given', () => {
    removeRoad(TULIP, 0);

    expect(TULIP.roads).toEqual([LEFT, RIGHT]);
  });

  it('changes no road when there is none at the index', () => {
    expect(removeRoad(TULIP, 2).roads).toEqual([LEFT, RIGHT]);
    expect(removeRoad(TULIP, -1).roads).toEqual([LEFT, RIGHT]);
  });
});

describe('setRoadType', () => {
  it('changes the type of the way out, keeping its points and the way in', () => {
    const after = setRoadType(TULIP, { kind: 'roadOut' }, 'dualCarriageway');

    expect(after.track.roadOut).toEqual({ ...TULIP.track.roadOut, type: 'dualCarriageway' });
    expect(after.track.roadIn).toBe(TULIP.track.roadIn);
    expect(after.roads).toBe(TULIP.roads);
  });

  it('changes the type of another road, keeping its points and the rest', () => {
    const after = setRoadType(TULIP, { kind: 'road', index: 1 }, 'lowVisibilityTrack');

    expect(after.roads).toEqual([LEFT, { ...RIGHT, type: 'lowVisibilityTrack' }]);
    expect(after.roads[0]).toBe(LEFT);
    expect(after.track).toBe(TULIP.track);
  });

  it('changes no road when there is none at the index', () => {
    expect(setRoadType(TULIP, { kind: 'road', index: 2 }, 'track').roads).toEqual([LEFT, RIGHT]);
  });
});

describe('wholeCanvasPoint', () => {
  it('rounds a point to whole canvas units', () => {
    expect(wholeCanvasPoint({ x: 40.4, y: -39.6 })).toEqual({ x: 40, y: -40 });
  });

  it('never gives -0', () => {
    const point = wholeCanvasPoint({ x: -0.4, y: -0.2 });

    expect(Object.is(point.x, 0)).toBe(true);
    expect(Object.is(point.y, 0)).toBe(true);
  });
});
