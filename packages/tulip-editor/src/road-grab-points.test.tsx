// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { CanvasPoint, Road, RoadRef } from '@roadbook-maker/core';
import { cleanup, render } from '@testing-library/react';
import Konva from 'konva';
import { Layer, Stage } from 'react-konva';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RoadGrabPoints, type RoadGrabPointsProps } from './road-grab-points';

afterEach(cleanup);

/** A road from (-10, 5) to (60, 0), relative to the junction, which is at (100, 85). */
const ROAD: Road = { start: { x: -10, y: 5 }, end: { x: 60, y: 0 }, type: 'track', handles: [] };

/** Renders the grab points of a road, {@link ROAD} unless given, and returns their Konva groups. */
function renderGrabPoints(
  roadRef: RoadRef,
  {
    road = ROAD,
    onDrop = vi.fn(),
    onRemoveHandle = vi.fn(),
    selectedHandle = null,
    onSelectHandle = vi.fn(),
  }: Partial<
    Pick<
      RoadGrabPointsProps,
      'road' | 'onDrop' | 'onRemoveHandle' | 'selectedHandle' | 'onSelectHandle'
    >
  > = {},
): Konva.Group[] {
  render(
    <Stage width={200} height={135}>
      <Layer>
        <RoadGrabPoints
          road={road}
          roadRef={roadRef}
          scale={1}
          fill="#2222ff"
          stroke="#111111"
          dragBound={(point: CanvasPoint) => point}
          onMove={vi.fn()}
          onDrop={onDrop}
          onRemoveHandle={onRemoveHandle}
          selectedHandle={selectedHandle}
          onSelectHandle={onSelectHandle}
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
    const [start] = renderGrabPoints(roadRef, { onDrop });

    start?.position({ x: 80, y: 70 });
    start?.fire('dragend');

    expect(onDrop).toHaveBeenCalledWith({ road: roadRef, end: 'start' }, { x: 80, y: 70 });
  });

  it('has one on each handle, after the ends, with the colours swapped', () => {
    const curved: Road = { ...ROAD, handles: [{ x: 20, y: -20 }] };
    const grabs = renderGrabPoints({ kind: 'roadOut' }, { road: curved });

    expect(grabs.map((grab) => grab.position())).toEqual([
      { x: 160, y: 85 },
      { x: 120, y: 65 },
    ]);
    const [, endDot] = grabs[0]?.find<Konva.Circle>('Circle') ?? [];
    const [, handleDot] = grabs[1]?.find<Konva.Circle>('Circle') ?? [];
    expect([endDot?.fill(), endDot?.stroke()]).toEqual(['#2222ff', '#111111']);
    expect([handleDot?.fill(), handleDot?.stroke()]).toEqual(['#111111', '#2222ff']);
  });

  it('tells which handle of which road was dropped, and where', () => {
    const onDrop = vi.fn();
    const curved: Road = {
      ...ROAD,
      handles: [
        { x: 20, y: -20 },
        { x: 40, y: -20 },
      ],
    };
    const grabs = renderGrabPoints({ kind: 'roadOut' }, { road: curved, onDrop });

    grabs[2]?.position({ x: 150, y: 50 });
    grabs[2]?.fire('dragend');

    expect(onDrop).toHaveBeenCalledWith(
      { road: { kind: 'roadOut' }, handle: 1 },
      { x: 150, y: 50 },
    );
  });

  it('asks to remove a handle when it is double-tapped, but not an end', () => {
    const onRemoveHandle = vi.fn();
    const curved: Road = { ...ROAD, handles: [{ x: 20, y: -20 }] };
    const [start, end, handle] = renderGrabPoints(
      { kind: 'road', index: 1 },
      { road: curved, onRemoveHandle },
    );

    start?.fire('dblclick');
    end?.fire('dbltap');
    handle?.fire('dbltap');

    expect(onRemoveHandle).toHaveBeenCalledExactlyOnceWith({
      road: { kind: 'road', index: 1 },
      handle: 0,
    });
  });

  it('selects a handle when its grab point is tapped', () => {
    const onSelectHandle = vi.fn();
    const curved: Road = {
      ...ROAD,
      handles: [
        { x: 20, y: -20 },
        { x: 40, y: -20 },
      ],
    };
    const grabs = renderGrabPoints({ kind: 'roadOut' }, { road: curved, onSelectHandle });

    grabs[2]?.fire('click');

    expect(onSelectHandle).toHaveBeenCalledExactlyOnceWith(1);
  });

  it('puts a ring around the selected handle only', () => {
    const curved: Road = {
      ...ROAD,
      handles: [
        { x: 20, y: -20 },
        { x: 40, y: -20 },
      ],
    };
    const grabs = renderGrabPoints({ kind: 'roadOut' }, { road: curved, selectedHandle: 0 });

    const rings = grabs.map((grab) => grab.find('.selected-ring').length);
    expect(rings).toEqual([0, 1, 0]);
  });
});
