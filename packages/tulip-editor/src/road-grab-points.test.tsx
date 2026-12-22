// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { CanvasPoint, Road, RoadRef } from '@roadbook-maker/core';
import { cleanup, render } from '@testing-library/react';
import Konva from 'konva';
import { Layer, Stage } from 'react-konva';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RoadGrabPoints } from './road-grab-points';

afterEach(cleanup);

/** A road from (-10, 5) to (60, 0), relative to the junction, which is at (100, 85). */
const ROAD: Road = { start: { x: -10, y: 5 }, end: { x: 60, y: 0 }, type: 'track', handles: [] };

/** Renders the grab points of `road` and returns their Konva groups, in order. */
function renderGrabPoints(roadRef: RoadRef, onDrop = vi.fn()): Konva.Group[] {
  render(
    <Stage width={200} height={135}>
      <Layer>
        <RoadGrabPoints
          road={ROAD}
          roadRef={roadRef}
          scale={1}
          fill="#2222ff"
          stroke="#111111"
          dragBound={(point: CanvasPoint) => point}
          onMove={vi.fn()}
          onDrop={onDrop}
        />
      </Layer>
    </Stage>,
  );
  return Konva.stages.at(-1)?.find<Konva.Group>('Group') ?? [];
}

describe('RoadGrabPoints', () => {
  it('has one on each end of another road, on the canvas', () => {
    const grabs = renderGrabPoints({ kind: 'road', index: 0 });

    expect(grabs.map((grab) => grab.position())).toEqual([
      { x: 90, y: 90 },
      { x: 160, y: 85 },
    ]);
  });

  it('has one only on the end of the way out', () => {
    const grabs = renderGrabPoints({ kind: 'roadOut' });

    expect(grabs.map((grab) => grab.position())).toEqual([{ x: 160, y: 85 }]);
  });

  it('tells which end of which road was dropped, and where', () => {
    const onDrop = vi.fn();
    const roadRef: RoadRef = { kind: 'road', index: 2 };
    const [start] = renderGrabPoints(roadRef, onDrop);

    start?.position({ x: 80, y: 70 });
    start?.fire('dragend');

    expect(onDrop).toHaveBeenCalledWith({ road: roadRef, end: 'start' }, { x: 80, y: 70 });
  });
});
