// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { CanvasPoint } from '@roadbook-maker/core';
import { cleanup, render } from '@testing-library/react';
import Konva from 'konva';
import { Layer, Stage } from 'react-konva';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GrabPoint, type GrabPointProps } from './grab-point';

afterEach(cleanup);

/** Renders a grab point on a stage scaled by 2, and returns its Konva group. */
function renderGrabPoint(props: Partial<GrabPointProps> = {}): Konva.Group {
  render(
    <Stage width={400} height={270} scaleX={2} scaleY={2}>
      <Layer>
        <GrabPoint
          position={{ x: 100, y: 25 }}
          scale={2}
          fill="#2222ff"
          stroke="#111111"
          dragBound={(point: CanvasPoint) => point}
          onMove={vi.fn()}
          onDrop={vi.fn()}
          {...props}
        />
      </Layer>
    </Stage>,
  );
  const group = Konva.stages.at(-1)?.findOne<Konva.Group>('Group');
  if (group === undefined) throw new Error('No grab point was rendered');
  return group;
}

describe('GrabPoint', () => {
  it('is a draggable dot at its position, in canvas units', () => {
    const grab = renderGrabPoint();

    expect(grab.draggable()).toBe(true);
    expect(grab.position()).toEqual({ x: 100, y: 25 });
    const [, dot] = grab.find<Konva.Circle>('Circle');
    expect(dot?.fill()).toBe('#2222ff');
    expect(dot?.stroke()).toBe('#111111');
  });

  it('keeps its size on screen: at scale 2, half as many canvas units', () => {
    const [area, dot] = renderGrabPoint().find<Konva.Circle>('Circle');

    expect(area?.radius()).toBe(7);
    expect(dot?.radius()).toBe(3);
    expect(dot?.strokeWidth()).toBe(1);
  });

  it('has an invisible area, bigger than the dot, that catches the pointer', () => {
    const [area, dot] = renderGrabPoint().find<Konva.Circle>('Circle');

    expect(area?.fill()).toBe('transparent');
    expect(area?.radius()).toBeGreaterThan(dot?.radius() ?? Infinity);
  });

  it('gives its position while it is dragged, and when it is dropped', () => {
    const onMove = vi.fn();
    const onDrop = vi.fn();
    const grab = renderGrabPoint({ onMove, onDrop });

    grab.position({ x: 40, y: 45 });
    grab.fire('dragmove');
    grab.position({ x: 50, y: 55 });
    grab.fire('dragend');

    expect(onMove).toHaveBeenCalledWith({ x: 40, y: 45 });
    expect(onDrop).toHaveBeenCalledWith({ x: 50, y: 55 });
  });

  it('uses dragBound to keep it where it may go', () => {
    const dragBound = (point: CanvasPoint) => point;

    expect(renderGrabPoint({ dragBound }).dragBoundFunc()).toBe(dragBound);
  });

  it('calls onDoubleTap when it is double-clicked or double-tapped', () => {
    const onDoubleTap = vi.fn();
    const grab = renderGrabPoint({ onDoubleTap });

    grab.fire('dblclick');
    grab.fire('dbltap');

    expect(onDoubleTap).toHaveBeenCalledTimes(2);
  });

  it('calls onTap when it is clicked or tapped', () => {
    const onTap = vi.fn();
    const grab = renderGrabPoint({ onTap });

    grab.fire('click');
    grab.fire('tap');

    expect(onTap).toHaveBeenCalledTimes(2);
  });

  it('has a ring around it, in the colour of its outline, only when selected', () => {
    expect(renderGrabPoint().find('.selected-ring')).toHaveLength(0);
    cleanup();

    const [ring] = renderGrabPoint({ selected: true }).find<Konva.Circle>('.selected-ring');

    expect(ring?.stroke()).toBe('#111111');
    // 10 pixels on screen: at scale 2, 5 units, around the dot (3) and inside the grab area (7).
    expect(ring?.radius()).toBe(5);
    expect(ring?.listening()).toBe(false);
  });
});
