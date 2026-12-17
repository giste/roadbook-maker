// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { defaultTulip, type Road, type Tulip } from '@roadbook-maker/core';
import { cleanup, render } from '@testing-library/react';
import Konva from 'konva';
import { afterEach, describe, expect, it } from 'vitest';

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

const SIDE_ROAD: Road = { end: { x: -60, y: 0 }, type: 'track', handles: [] };

describe('TulipView', () => {
  it('scales the canvas to the given width, keeping its proportions', () => {
    render(<TulipView tulip={defaultTulip(0)} width={400} color="#000000" />);

    const stage = renderedStage();
    expect(stage.width()).toBe(400);
    expect(stage.height()).toBe(270);
    expect(stage.scale()).toEqual({ x: 2, y: 2 });
  });

  it('draws the other roads first, then the way in and the way out on top', () => {
    const tulip: Tulip = { ...defaultTulip(90), roads: [SIDE_ROAD] };

    render(<TulipView tulip={tulip} width={200} color="#000000" />);

    // In canvas units, from the top-left corner: the junction is at (100, 85).
    const roads = renderedLines().filter((line) => !line.closed());
    expect(roads.map((line) => line.points())).toEqual([
      [100, 85, 40, 85],
      [100, 85, 100, 120],
      [100, 85, 160, 85],
    ]);
  });

  it('draws every road in the given colour, as a track', () => {
    const tulip: Tulip = { ...defaultTulip(0), roads: [SIDE_ROAD] };

    render(<TulipView tulip={tulip} width={200} color="#123456" />);

    for (const line of renderedLines().filter((road) => !road.closed())) {
      expect(line.stroke()).toBe('#123456');
      expect(line.strokeWidth()).toBe(6);
    }
  });

  it('ends the way out in an arrow head, filled in the given colour, on top', () => {
    render(<TulipView tulip={defaultTulip(0)} width={200} color="#123456" />);

    const arrow = renderedLines().at(-1);
    expect(arrow?.closed()).toBe(true);
    expect(arrow?.fill()).toBe('#123456');
    // The way out goes straight up to (100, 25): the arrow's base is centred there.
    expect(arrow?.points().slice(2)).toEqual([110, 25, 90, 25]);
  });
});
