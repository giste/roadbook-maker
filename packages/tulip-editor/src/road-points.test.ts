// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Road } from '@roadbook-maker/core';
import { describe, expect, it } from 'vitest';

import { roadPoints } from './road-points';

// The junction is at (100, 85) from the top-left corner of the canvas.
describe('roadPoints', () => {
  it('starts a road without a start at the junction', () => {
    const road: Road = { end: { x: 0, y: -60 }, type: 'track', handles: [] };

    expect(roadPoints(road)).toEqual([100, 85, 100, 25]);
  });

  it('starts a road with a start there, relative to the junction', () => {
    const road: Road = {
      start: { x: -10, y: 5 },
      end: { x: 60, y: 0 },
      type: 'track',
      handles: [],
    };

    expect(roadPoints(road)).toEqual([90, 90, 160, 85]);
  });

  it('goes through the handles in order, between the start and the end', () => {
    const road: Road = {
      end: { x: 40, y: -40 },
      type: 'track',
      handles: [
        { x: 0, y: -20 },
        { x: 20, y: -40 },
      ],
    };

    expect(roadPoints(road)).toEqual([100, 85, 100, 65, 120, 45, 140, 45]);
  });
});
