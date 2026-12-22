// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { defaultTulip, type Tulip } from '@roadbook-maker/core';
import { describe, expect, it } from 'vitest';

import { withRoadAdded, withRoadEndMoved, withRoadMoved, withRoadOutEnd } from './tulip-edits';

describe('withRoadOutEnd', () => {
  it('moves the end of the way out, relative to the junction', () => {
    // The junction is at (100, 85) of the canvas.
    const after = withRoadOutEnd(defaultTulip(0), { x: 40, y: 45 });

    expect(after.track.roadOut.end).toEqual({ x: -60, y: -40 });
  });

  it('rounds the end to whole canvas units', () => {
    const after = withRoadOutEnd(defaultTulip(0), { x: 140.4, y: 44.6 });

    expect(after.track.roadOut.end).toEqual({ x: 40, y: -40 });
  });

  it('keeps the rest of the tulip', () => {
    const tulip: Tulip = {
      ...defaultTulip(0),
      roads: [{ end: { x: -60, y: 0 }, type: 'track', handles: [] }],
    };

    const after = withRoadOutEnd(tulip, { x: 40, y: 45 });

    expect(after.track.roadIn).toBe(tulip.track.roadIn);
    expect(after.roads).toBe(tulip.roads);
    expect(after.track.roadOut).toMatchObject({ type: 'track', handles: [] });
  });
});

describe('withRoadAdded', () => {
  it('adds a plain straight track from the junction to the point, relative to the junction', () => {
    const after = withRoadAdded(defaultTulip(0), { x: 40.4, y: 84.6 });

    expect(after.roads).toEqual([{ end: { x: -60, y: 0 }, type: 'track', handles: [] }]);
  });

  it('adds it after the other roads, keeping the track', () => {
    const tulip = withRoadAdded(defaultTulip(0), { x: 40, y: 85 });

    const after = withRoadAdded(tulip, { x: 160, y: 85 });

    expect(after.roads.map((road) => road.end)).toEqual([
      { x: -60, y: 0 },
      { x: 60, y: 0 },
    ]);
    expect(after.track).toBe(tulip.track);
  });
});

describe('withRoadMoved', () => {
  const tulip: Tulip = {
    ...defaultTulip(0),
    roads: [
      { end: { x: -60, y: 0 }, type: 'track', handles: [] },
      { end: { x: 60, y: 0 }, type: 'tarmacRoad', handles: [] },
    ],
  };

  it('moves the end of the road at the index, relative to the junction', () => {
    const after = withRoadMoved(tulip, 1, 'end', { x: 160.4, y: 44.6 });

    expect(after.roads[1]).toEqual({ end: { x: 60, y: -40 }, type: 'tarmacRoad', handles: [] });
  });

  it('moves the start away from the junction', () => {
    const after = withRoadMoved(tulip, 0, 'start', { x: 90, y: 75 });

    expect(after.roads[0]).toEqual({
      start: { x: -10, y: -10 },
      end: { x: -60, y: 0 },
      type: 'track',
      handles: [],
    });
  });

  it('keeps the other roads and the track', () => {
    const after = withRoadMoved(tulip, 0, 'end', { x: 40, y: 45 });

    expect(after.roads[1]).toBe(tulip.roads[1]);
    expect(after.track).toBe(tulip.track);
  });

  it('changes no road when there is none at the index', () => {
    const after = withRoadMoved(tulip, 2, 'end', { x: 40, y: 45 });

    expect(after.roads).toEqual(tulip.roads);
  });
});

describe('withRoadEndMoved', () => {
  const tulip: Tulip = {
    ...defaultTulip(0),
    roads: [{ end: { x: -60, y: 0 }, type: 'track', handles: [] }],
  };

  it('moves the end of the way out', () => {
    const after = withRoadEndMoved(
      tulip,
      { road: { kind: 'roadOut' }, end: 'end' },
      { x: 40, y: 45 },
    );

    expect(after).toEqual(withRoadOutEnd(tulip, { x: 40, y: 45 }));
  });

  it('moves only the end of the way out, which always starts at the junction', () => {
    const after = withRoadEndMoved(
      tulip,
      { road: { kind: 'roadOut' }, end: 'start' },
      { x: 40, y: 45 },
    );

    expect(after).toEqual(withRoadOutEnd(tulip, { x: 40, y: 45 }));
  });

  it('moves either end of another road', () => {
    const road = { kind: 'road', index: 0 } as const;

    expect(withRoadEndMoved(tulip, { road, end: 'start' }, { x: 90, y: 75 })).toEqual(
      withRoadMoved(tulip, 0, 'start', { x: 90, y: 75 }),
    );
    expect(withRoadEndMoved(tulip, { road, end: 'end' }, { x: 40, y: 45 })).toEqual(
      withRoadMoved(tulip, 0, 'end', { x: 40, y: 45 }),
    );
  });
});
