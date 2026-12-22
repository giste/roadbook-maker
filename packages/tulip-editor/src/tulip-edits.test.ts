// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { defaultTulip, type Road, type Tulip } from '@roadbook-maker/core';
import { describe, expect, it } from 'vitest';

import {
  withHandleAt,
  withHandleMoved,
  withRoadAdded,
  withRoadEndMoved,
  withRoadMoved,
  withRoadOutEnd,
  withRoadPointMoved,
} from './tulip-edits';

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

describe('withHandleMoved', () => {
  const curved = {
    end: { x: -60, y: -40 },
    type: 'track',
    handles: [
      { x: -30, y: 0 },
      { x: -60, y: -10 },
    ],
  } as const;
  const tulip: Tulip = {
    ...defaultTulip(0),
    track: { ...defaultTulip(0).track, roadOut: { ...defaultTulip(0).track.roadOut, ...curved } },
    roads: [curved],
  };

  it('moves the handle at the index of another road, relative to the junction', () => {
    // The junction is at (100, 85) of the canvas.
    const after = withHandleMoved(
      tulip,
      { road: { kind: 'road', index: 0 }, handle: 1 },
      {
        x: 50,
        y: 70,
      },
    );

    expect(after.roads[0]?.handles).toEqual([
      { x: -30, y: 0 },
      { x: -50, y: -15 },
    ]);
    expect(after.track).toBe(tulip.track);
  });

  it('moves a handle of the way out, in whole canvas units', () => {
    const after = withHandleMoved(
      tulip,
      { road: { kind: 'roadOut' }, handle: 0 },
      {
        x: 60.4,
        y: 84.6,
      },
    );

    expect(after.track.roadOut.handles).toEqual([
      { x: -40, y: 0 },
      { x: -60, y: -10 },
    ]);
    expect(after.roads).toBe(tulip.roads);
  });

  it('changes nothing when there is no such handle or road', () => {
    expect(
      withHandleMoved(tulip, { road: { kind: 'road', index: 0 }, handle: 5 }, { x: 0, y: 0 }),
    ).toEqual(tulip);
    expect(
      withHandleMoved(tulip, { road: { kind: 'road', index: 3 }, handle: 0 }, { x: 0, y: 0 }),
    ).toEqual(tulip);
  });
});

describe('withRoadPointMoved', () => {
  const tulip: Tulip = {
    ...defaultTulip(0),
    roads: [{ end: { x: -60, y: 0 }, type: 'track', handles: [{ x: -30, y: 0 }] }],
  };
  const road = { kind: 'road', index: 0 } as const;

  it('moves an end', () => {
    expect(withRoadPointMoved(tulip, { road, end: 'end' }, { x: 40, y: 45 })).toEqual(
      withRoadEndMoved(tulip, { road, end: 'end' }, { x: 40, y: 45 }),
    );
  });

  it('moves a handle', () => {
    expect(withRoadPointMoved(tulip, { road, handle: 0 }, { x: 70, y: 60 })).toEqual(
      withHandleMoved(tulip, { road, handle: 0 }, { x: 70, y: 60 }),
    );
  });
});

describe('withHandleAt', () => {
  // The junction is at (100, 85) of the canvas.
  const straight: Road = { end: { x: -60, y: 0 }, type: 'track', handles: [] };
  const tulip: Tulip = { ...defaultTulip(0), roads: [straight] };
  const road = { kind: 'road', index: 0 } as const;

  it('adds a handle where the road was double-tapped, relative to the junction', () => {
    const after = withHandleAt(tulip, road, { x: 70.4, y: 87.6 });

    expect(after.roads[0]?.handles).toEqual([{ x: -30, y: 3 }]);
  });

  it('puts it in the nearest stretch, so the road keeps its points in order', () => {
    // Stretches: junction → (-40, 0) → (-40, -40) → end (0, -40).
    const curved: Road = {
      end: { x: 0, y: -40 },
      type: 'track',
      handles: [
        { x: -40, y: 0 },
        { x: -40, y: -40 },
      ],
    };

    // Near the middle stretch, at (-42, -20) from the junction.
    const after = withHandleAt({ ...tulip, roads: [curved] }, road, { x: 58, y: 65 });

    expect(after.roads[0]?.handles).toEqual([
      { x: -40, y: 0 },
      { x: -42, y: -20 },
      { x: -40, y: -40 },
    ]);
  });

  it('adds a handle to the way out', () => {
    // The default way out goes straight up from the junction.
    const after = withHandleAt(tulip, { kind: 'roadOut' }, { x: 102, y: 60 });

    expect(after.track.roadOut.handles).toEqual([{ x: 2, y: -25 }]);
    expect(after.roads).toBe(tulip.roads);
  });

  it('changes no road when there is none at the index', () => {
    expect(withHandleAt(tulip, { kind: 'road', index: 3 }, { x: 70, y: 85 })).toEqual(tulip);
  });
});
