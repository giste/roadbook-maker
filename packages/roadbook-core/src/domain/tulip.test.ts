// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { defaultTulip } from './default-tulip';
import { removeRoad, type Road, type Tulip } from './tulip';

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
