// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Road, RoadType } from '@roadbook-maker/core';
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
    const line = renderLine(
      <RoadShape road={ROAD} color="#111111" secondaryColor="#888888" endMark="none" scale={2} />,
    );

    // The junction is at (100, 85) of the canvas.
    expect(line.points()).toEqual([100, 85, 40, 85]);
    expect(line.stroke()).toBe('#111111');
  });

  // A solid line has no dash: Konva gives undefined, whatever its types say.
  it.each<{ type: RoadType; width: number; dash?: number[] }>([
    { type: 'track', width: 6 },
    { type: 'smallTrack', width: 4 },
    { type: 'lowVisibilityTrack', width: 4, dash: [15, 5, 5, 5] },
    { type: 'offTrack', width: 4, dash: [5, 5] },
  ])('draws a $type $width units wide, dashed $dash', ({ type, width, dash }) => {
    const line = renderLine(
      <RoadShape
        road={{ ...ROAD, type }}
        color="#111111"
        secondaryColor="#888888"
        endMark="none"
        scale={2}
      />,
    );

    expect(line.strokeWidth()).toBe(width);
    expect(line.dash()).toEqual(dash);
  });

  it('draws square ends and sharp corners, as Roadbook Navigator does', () => {
    const line = renderLine(
      <RoadShape road={ROAD} color="#111111" secondaryColor="#888888" endMark="none" scale={2} />,
    );

    expect(line.lineCap()).toBe('butt');
    expect(line.lineJoin()).toBe('miter');
  });

  it('can be tapped in the gaps of a dashed road', () => {
    const offTrack: Road = { ...ROAD, type: 'offTrack' };
    renderLine(
      <RoadShape
        road={offTrack}
        color="#111111"
        secondaryColor="#888888"
        endMark="none"
        scale={2}
        onSelect={vi.fn()}
      />,
    );

    // Dashes of 5 units from the junction (100, 85) leftwards: 95 to 90 is a gap. In pixels, at
    // scale 2, its middle is at (185, 170).
    const stage = Konva.stages.at(-1);
    expect(stage?.getIntersection({ x: 185, y: 170 })).toBeInstanceOf(Konva.Line);
    // Well away from the road, nothing.
    expect(stage?.getIntersection({ x: 185, y: 220 })).toBeNull();
  });

  it('does not listen to the pointer without onSelect', () => {
    const line = renderLine(
      <RoadShape road={ROAD} color="#111111" secondaryColor="#888888" endMark="none" scale={2} />,
    );

    expect(line.listening()).toBe(false);
  });

  it('calls onSelect when the road is clicked or tapped', () => {
    const onSelect = vi.fn();
    const line = renderLine(
      <RoadShape
        road={ROAD}
        color="#111111"
        secondaryColor="#888888"
        endMark="none"
        scale={2}
        onSelect={onSelect}
      />,
    );

    line.fire('click');
    line.fire('tap');

    expect(line.listening()).toBe(true);
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it('catches the pointer in an area wider than the line, sized in pixels on screen', () => {
    const line = renderLine(
      <RoadShape
        road={ROAD}
        color="#111111"
        secondaryColor="#888888"
        endMark="none"
        scale={2}
        onSelect={vi.fn()}
      />,
    );

    // 20 pixels on screen, at scale 2.
    expect(line.hitStrokeWidth()).toBe(10);
    expect(line.hitStrokeWidth()).toBeGreaterThan(line.strokeWidth());
  });
});

describe('RoadShape end marks', () => {
  it('ends with nothing', () => {
    const lines = renderLines(
      <RoadShape road={ROAD} color="#111111" secondaryColor="#888888" endMark="none" scale={2} />,
    );

    expect(lines).toHaveLength(1);
  });

  it('ends in an arrow head, filled in its colour', () => {
    const [, arrow] = renderLines(
      <RoadShape road={ROAD} color="#111111" secondaryColor="#888888" endMark="arrow" scale={2} />,
    );

    expect(arrow?.closed()).toBe(true);
    expect(arrow?.fill()).toBe('#111111');
  });

  it('ends in a bar across, 2 units wide, in its colour', () => {
    const [, bar] = renderLines(
      <RoadShape road={ROAD} color="#111111" secondaryColor="#888888" endMark="bar" scale={2} />,
    );

    // The road goes left to (40, 85): the bar is upright there.
    expect(bar?.name()).toBe('end-bar');
    expect(bar?.points()).toEqual([40, 75, 40, 95]);
    expect(bar?.stroke()).toBe('#111111');
    expect(bar?.strokeWidth()).toBe(2);
  });

  it('selects the road when its end mark is tapped', () => {
    const onSelect = vi.fn();
    const [, bar] = renderLines(
      <RoadShape
        road={ROAD}
        color="#111111"
        secondaryColor="#888888"
        endMark="bar"
        scale={2}
        onSelect={onSelect}
      />,
    );

    bar?.fire('click');

    expect(onSelect).toHaveBeenCalledOnce();
  });
});

describe('RoadShape with two edges', () => {
  it('draws a tarmac road as its outline, 6 units wide, with edges 2 units wide', () => {
    const line = renderLine(
      <RoadShape
        road={{ ...ROAD, type: 'tarmacRoad' }}
        color="#111111"
        secondaryColor="#888888"
        endMark="none"
        scale={2}
      />,
    );

    // From the junction (100, 85) leftwards: 3 units to each side, closed across both ends.
    expect(line.points()).toEqual([100, 88, 40, 88, 40, 82, 100, 82]);
    expect(line.closed()).toBe(true);
    expect(line.fillEnabled() && line.fill()).toBeFalsy();
    expect(line.stroke()).toBe('#111111');
    expect(line.strokeWidth()).toBe(2);
  });

  it('draws a dual carriageway as its centre line, then its outline 8 units wide', () => {
    const [centre, outline] = renderLines(
      <RoadShape
        road={{ ...ROAD, type: 'dualCarriageway' }}
        color="#111111"
        secondaryColor="#888888"
        endMark="none"
        scale={2}
      />,
    );

    expect(centre?.points()).toEqual([100, 85, 40, 85]);
    expect(centre?.stroke()).toBe('#888888');
    expect(centre?.strokeWidth()).toBe(2);
    expect(outline?.points()).toEqual([100, 89, 40, 89, 40, 81, 100, 81]);
    expect(outline?.closed()).toBe(true);
    expect(outline?.stroke()).toBe('#111111');
  });

  it('selects a dual carriageway tapped on any of its lines', () => {
    const onSelect = vi.fn();
    const lines = renderLines(
      <RoadShape
        road={{ ...ROAD, type: 'dualCarriageway' }}
        color="#111111"
        secondaryColor="#888888"
        endMark="none"
        scale={2}
        onSelect={onSelect}
      />,
    );

    for (const line of lines) line.fire('click');

    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it('can be tapped between the edges of a tarmac road', () => {
    renderLine(
      <RoadShape
        road={{ ...ROAD, type: 'tarmacRoad' }}
        color="#111111"
        secondaryColor="#888888"
        endMark="none"
        scale={2}
        onSelect={vi.fn()}
      />,
    );

    // The middle of the road, at (70, 85) in canvas units: (140, 170) in pixels at scale 2.
    expect(Konva.stages.at(-1)?.getIntersection({ x: 140, y: 170 })).toBeInstanceOf(Konva.Line);
  });
});

describe('RoadHalo', () => {
  it('draws the road wider and see-through, without listening to the pointer', () => {
    const [halo, road] = renderLines(
      <>
        <RoadHalo road={ROAD} color="#2222ff" />
        <RoadShape road={ROAD} color="#2222ff" secondaryColor="#888888" endMark="none" scale={2} />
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
