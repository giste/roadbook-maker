// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { defaultTulip, type Tulip } from '@roadbook-maker/core';
import { describe, expect, it } from 'vitest';

import { withRoadOutEnd } from './tulip-edits';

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
