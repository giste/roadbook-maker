// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Road } from '@roadbook-maker/core';
import { cleanup, render } from '@testing-library/react';
import Konva from 'konva';
import type { ReactNode } from 'react';
import { Layer, Stage } from 'react-konva';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RoadHalo, RoadShape } from './road-shape';

afterEach(cleanup);

/** Renders Konva shapes on a stage scaled by 2, and returns the lines drawn, in order. */
function renderLines(shapes: ReactNode): Konva.Line[] {
  render(
    <Stage width={400} height={270} scaleX={2} scaleY={2}>
      <Layer>{shapes}</Layer>
    </Stage>,
  );
  return Konva.stages.at(-1)?.find<Konva.Line>('Line') ?? [];
}

/** Renders one Konva shape on a stage scaled by 2, and returns the line drawn. */
function renderLine(shape: ReactNode): Konva.Line {
  const [line] = renderLines(shape);
  if (line === undefined) throw new Error('No line was rendered');
  return line;
}

const ROAD: Road = { end: { x: -60, y: 0 }, type: 'track', handles: [] };

describe('RoadShape', () => {
  it('draws the road from the junction, in canvas units, in its colour', () => {
    const line = renderLine(<RoadShape road={ROAD} color="#111111" scale={2} />);

    // The junction is at (100, 85) of the canvas.
    expect(line.points()).toEqual([100, 85, 40, 85]);
    expect(line.stroke()).toBe('#111111');
  });

  it('does not listen to the pointer without onSelect', () => {
    const line = renderLine(<RoadShape road={ROAD} color="#111111" scale={2} />);

    expect(line.listening()).toBe(false);
  });

  it('calls onSelect when the road is clicked or tapped', () => {
    const onSelect = vi.fn();
    const line = renderLine(
      <RoadShape road={ROAD} color="#111111" scale={2} onSelect={onSelect} />,
    );

    line.fire('click');
    line.fire('tap');

    expect(line.listening()).toBe(true);
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it('catches the pointer in an area wider than the line, sized in pixels on screen', () => {
    const line = renderLine(<RoadShape road={ROAD} color="#111111" scale={2} onSelect={vi.fn()} />);

    // 20 pixels on screen, at scale 2.
    expect(line.hitStrokeWidth()).toBe(10);
    expect(line.hitStrokeWidth()).toBeGreaterThan(line.strokeWidth());
  });
});

describe('RoadHalo', () => {
  it('draws the road wider and see-through, without listening to the pointer', () => {
    const [halo, road] = renderLines(
      <>
        <RoadHalo road={ROAD} color="#2222ff" />
        <RoadShape road={ROAD} color="#2222ff" scale={2} />
      </>,
    );

    expect(halo?.name()).toBe('halo');
    expect(halo?.points()).toEqual(road?.points());
    expect(halo?.stroke()).toBe('#2222ff');
    expect(halo?.strokeWidth()).toBeGreaterThan(road?.strokeWidth() ?? Infinity);
    expect(halo?.opacity()).toBeLessThan(1);
    expect(halo?.listening()).toBe(false);
  });
});
