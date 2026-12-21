// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { defaultTulip, type Road, type Tulip } from '@roadbook-maker/core';
import { act, cleanup, render } from '@testing-library/react';
import Konva from 'konva';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { withRoadOutEnd } from './tulip-edits';
import { TulipView } from './tulip-view';

// Konva draws on a real canvas in jsdom, thanks to @napi-rs/canvas, so the tests look at the
// shapes it holds.

afterEach(cleanup);

/** The Konva stage that the last render made. */
function renderedStage(): Konva.Stage {
  const stage = Konva.stages.at(-1);
  if (stage === undefined) throw new Error('No Konva stage was rendered');
  return stage;
}

/** The lines on the stage, in drawing order. */
function renderedLines(): Konva.Line[] {
  return renderedStage().find<Konva.Line>('Line');
}

/** The roads on the stage, in drawing order: the lines after the junction mark, but the arrow. */
function renderedRoads(): Konva.Line[] {
  return renderedLines()
    .slice(1)
    .filter((line) => !line.closed());
}

/** Ink and track colours that the tests can tell apart. */
const COLORS = { ink: '#111111', track: '#2222ff' };

const SIDE_ROAD: Road = { end: { x: -60, y: 0 }, type: 'track', handles: [] };

describe('TulipView', () => {
  it('scales the canvas to the given width, keeping its proportions', () => {
    render(<TulipView tulip={defaultTulip(0)} width={400} colors={COLORS} />);

    const stage = renderedStage();
    expect(stage.width()).toBe(400);
    expect(stage.height()).toBe(270);
    expect(stage.scale()).toEqual({ x: 2, y: 2 });
  });

  it('draws the other roads first, then the way in and the way out on top', () => {
    const tulip: Tulip = { ...defaultTulip(90), roads: [SIDE_ROAD] };

    render(<TulipView tulip={tulip} width={200} colors={COLORS} />);

    // In canvas units, from the top-left corner: the junction is at (100, 85).
    expect(renderedRoads().map((line) => line.points())).toEqual([
      [100, 85, 40, 85],
      [100, 85, 100, 120],
      [100, 85, 160, 85],
    ]);
  });

  it('draws the other roads in ink, and the track in its own colour', () => {
    const tulip: Tulip = { ...defaultTulip(0), roads: [SIDE_ROAD] };

    render(<TulipView tulip={tulip} width={200} colors={COLORS} />);

    const roads = renderedRoads();
    expect(roads.map((line) => line.stroke())).toEqual([COLORS.ink, COLORS.track, COLORS.track]);
    for (const line of roads) expect(line.strokeWidth()).toBe(6);
  });

  it('ends the way out in an arrow head, in the track colour, on top', () => {
    render(<TulipView tulip={defaultTulip(0)} width={200} colors={COLORS} />);

    const arrow = renderedLines().at(-1);
    expect(arrow?.closed()).toBe(true);
    expect(arrow?.fill()).toBe(COLORS.track);
    // The way out goes straight up to (100, 25): the arrow's base is centred there.
    expect(arrow?.points().slice(2)).toEqual([110, 25, 90, 25]);
  });

  it('draws the junction mark first, in ink, down and to the right of the junction', () => {
    render(<TulipView tulip={defaultTulip(0)} width={200} colors={COLORS} />);

    const [mark] = renderedLines();
    expect(mark?.points()).toEqual([100, 85, 115, 100]);
    expect(mark?.stroke()).toBe(COLORS.ink);
    expect(mark?.strokeWidth()).toBe(2);
    const dot = renderedStage().findOne<Konva.Circle>('Circle');
    expect(dot?.position()).toEqual({ x: 115, y: 100 });
    expect(dot?.radius()).toBe(3);
    expect(dot?.fill()).toBe(COLORS.ink);
  });

  it('has no grab point without onChange', () => {
    render(<TulipView tulip={defaultTulip(0)} width={200} colors={COLORS} />);

    expect(renderedStage().find('Group')).toHaveLength(0);
  });

  it('has a draggable grab point on the end of the way out with onChange', () => {
    render(<TulipView tulip={defaultTulip(0)} width={400} colors={COLORS} onChange={vi.fn()} />);

    const grab = renderedStage().findOne<Konva.Group>('Group');
    expect(grab?.draggable()).toBe(true);
    // The way out goes straight up to (100, 25), in canvas units.
    expect(grab?.position()).toEqual({ x: 100, y: 25 });
    // Its sizes are pixels on screen: at scale 2, half as many canvas units.
    const [area, point] = grab?.find<Konva.Circle>('Circle') ?? [];
    expect(area?.radius()).toBe(7);
    expect(point?.radius()).toBe(3);
  });

  it('moves the way out while the grab point is dragged', () => {
    const onChange = vi.fn();
    render(<TulipView tulip={defaultTulip(0)} width={200} colors={COLORS} onChange={onChange} />);
    const grab = renderedStage().findOne<Konva.Group>('Group');

    act(() => {
      grab?.position({ x: 40, y: 45 });
      grab?.fire('dragmove');
    });

    expect(renderedRoads().at(-1)?.points()).toEqual([100, 85, 40, 45]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('gives the edited tulip to onChange when the grab point is dropped', () => {
    const onChange = vi.fn();
    render(<TulipView tulip={defaultTulip(0)} width={200} colors={COLORS} onChange={onChange} />);
    const grab = renderedStage().findOne<Konva.Group>('Group');

    act(() => {
      grab?.position({ x: 40, y: 45 });
      grab?.fire('dragend');
    });

    expect(onChange).toHaveBeenCalledWith(withRoadOutEnd(defaultTulip(0), { x: 40, y: 45 }));
  });
});
