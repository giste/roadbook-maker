// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Road } from '@roadbook-maker/core';
import { describe, expect, it } from 'vitest';

import { handlesOnCanvas, roadEndOnCanvas, roadPoints } from './road-points';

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

describe('roadEndOnCanvas', () => {
  const road: Road = { start: { x: -10, y: 5 }, end: { x: 60, y: 0 }, type: 'track', handles: [] };

  it('gives the start or the end of a road, from the top-left corner', () => {
    expect(roadEndOnCanvas(road, 'start')).toEqual({ x: 90, y: 90 });
    expect(roadEndOnCanvas(road, 'end')).toEqual({ x: 160, y: 85 });
  });

  it('gives the junction as the start of a road without one', () => {
    const { start: _, ...fromJunction } = road;

    expect(roadEndOnCanvas(fromJunction, 'start')).toEqual({ x: 100, y: 85 });
  });
});

describe('handlesOnCanvas', () => {
  it('gives where the handles are on the canvas, in order', () => {
    const road: Road = {
      end: { x: 40, y: -40 },
      type: 'track',
      handles: [
        { x: 20, y: 0 },
        { x: 40, y: -20 },
      ],
    };

    expect(handlesOnCanvas(road)).toEqual([
      { x: 120, y: 85 },
      { x: 140, y: 65 },
    ]);
  });

  it('gives none for a straight road', () => {
    expect(handlesOnCanvas({ end: { x: 40, y: 0 }, type: 'track', handles: [] })).toEqual([]);
  });
});
