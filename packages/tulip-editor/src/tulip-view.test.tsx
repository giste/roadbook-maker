// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { defaultTulip, removeHandle, type Road, type Tulip } from '@roadbook-maker/core';
import { act, cleanup, render } from '@testing-library/react';
import Konva from 'konva';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { withHandleAt, withRoadMoved, withRoadOutEnd } from './tulip-edits';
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

/**
 * The roads on the stage, in drawing order: the lines after the junction mark, but the arrow,
 * the bars at the end of the other roads and the halo under the selected road.
 */
function renderedRoads(): Konva.Line[] {
  return renderedLines()
    .slice(1)
    .filter((line) => !line.closed() && !['halo', 'end-bar'].includes(line.name()));
}

/** Ink and track colours that the tests can tell apart. */
const COLORS = {
  ink: '#111111',
  track: '#2222ff',
  inkSecondary: '#888888',
  trackSecondary: '#ffffff',
};

/** The grab points on the stage, in drawing order: the last one is on top. */
function renderedGrabPoints(): Konva.Group[] {
  return renderedStage().find<Konva.Group>('Group');
}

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

  it('ends the other roads in a bar across, in ink, and the way in with nothing', () => {
    const tulip: Tulip = { ...defaultTulip(0), roads: [SIDE_ROAD] };

    render(<TulipView tulip={tulip} width={200} colors={COLORS} />);

    // One bar, at the end of the side road, which goes left to (40, 85).
    const bars = renderedStage().find<Konva.Line>('.end-bar');
    expect(bars.map((bar) => bar.points())).toEqual([[40, 75, 40, 95]]);
    expect(bars[0]?.stroke()).toBe(COLORS.ink);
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

  describe('selecting a road', () => {
    const tulip: Tulip = { ...defaultTulip(0), roads: [SIDE_ROAD] };

    it('selects the road the user taps, or the way out', () => {
      const onSelectRoad = vi.fn();
      render(<TulipView tulip={tulip} width={200} colors={COLORS} onSelectRoad={onSelectRoad} />);
      const [sideRoad, , roadOut] = renderedRoads();

      sideRoad?.fire('click');
      roadOut?.fire('tap');

      expect(onSelectRoad.mock.calls).toEqual([
        [{ kind: 'road', index: 0 }],
        [{ kind: 'roadOut' }],
      ]);
    });

    it('does not select the way in', () => {
      render(<TulipView tulip={tulip} width={200} colors={COLORS} onSelectRoad={vi.fn()} />);

      expect(renderedRoads()[1]?.listening()).toBe(false);
    });

    it('clears the selection when the user taps elsewhere on the canvas', () => {
      const onSelectRoad = vi.fn();
      render(<TulipView tulip={tulip} width={200} colors={COLORS} onSelectRoad={onSelectRoad} />);

      renderedStage().fire('click');

      expect(onSelectRoad).toHaveBeenCalledWith(null);
    });

    it('draws a halo under the selected road', () => {
      render(
        <TulipView
          tulip={tulip}
          width={200}
          colors={COLORS}
          selectedRoad={{ kind: 'road', index: 0 }}
        />,
      );

      // The halo is the first line after the junction mark, under every road.
      const halo = renderedLines()[1];
      expect(halo?.name()).toBe('halo');
      expect(halo?.points()).toEqual([100, 85, 40, 85]);
      expect(halo?.stroke()).toBe(COLORS.track);
      expect(halo?.strokeWidth()).toBeGreaterThan(renderedRoads()[0]?.strokeWidth() ?? 0);
    });
  });

  describe('grab points', () => {
    const tulip: Tulip = {
      ...defaultTulip(0),
      roads: [{ ...SIDE_ROAD, start: { x: 10, y: 10 } }],
    };

    it('has none without onChange, or with no road selected', () => {
      render(
        <TulipView tulip={tulip} width={200} colors={COLORS} selectedRoad={{ kind: 'roadOut' }} />,
      );
      expect(renderedGrabPoints()).toHaveLength(0);
      cleanup();

      render(<TulipView tulip={tulip} width={200} colors={COLORS} onChange={vi.fn()} />);
      expect(renderedGrabPoints()).toHaveLength(0);
    });

    it('has a draggable one on the end of the selected way out', () => {
      render(
        <TulipView
          tulip={tulip}
          width={400}
          colors={COLORS}
          selectedRoad={{ kind: 'roadOut' }}
          onChange={vi.fn()}
        />,
      );

      const grabs = renderedGrabPoints();
      expect(grabs).toHaveLength(1);
      expect(grabs[0]?.draggable()).toBe(true);
      // The way out goes straight up to (100, 25), in canvas units.
      expect(grabs[0]?.position()).toEqual({ x: 100, y: 25 });
      // Its sizes are pixels on screen: at scale 2, half as many canvas units.
      const [area, point] = grabs[0]?.find<Konva.Circle>('Circle') ?? [];
      expect(area?.radius()).toBe(7);
      expect(point?.radius()).toBe(3);
    });

    it('has one on each end of another selected road', () => {
      render(
        <TulipView
          tulip={tulip}
          width={200}
          colors={COLORS}
          selectedRoad={{ kind: 'road', index: 0 }}
          onChange={vi.fn()}
        />,
      );

      // In canvas units, from the top-left corner: the start, then the end.
      expect(renderedGrabPoints().map((grab) => grab.position())).toEqual([
        { x: 110, y: 95 },
        { x: 40, y: 85 },
      ]);
    });

    it('puts the start of a road with none on the junction', () => {
      render(
        <TulipView
          tulip={{ ...tulip, roads: [SIDE_ROAD] }}
          width={200}
          colors={COLORS}
          selectedRoad={{ kind: 'road', index: 0 }}
          onChange={vi.fn()}
        />,
      );

      expect(renderedGrabPoints()[0]?.position()).toEqual({ x: 100, y: 85 });
    });

    it('moves the road while one is dragged', () => {
      const onChange = vi.fn();
      render(
        <TulipView
          tulip={tulip}
          width={200}
          colors={COLORS}
          selectedRoad={{ kind: 'road', index: 0 }}
          onChange={onChange}
        />,
      );
      const start = renderedGrabPoints()[0];

      act(() => {
        start?.position({ x: 90, y: 75 });
        start?.fire('dragmove');
      });

      expect(renderedRoads()[0]?.points()).toEqual([90, 75, 40, 85]);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('gives the edited way out to onChange when its grab point is dropped', () => {
      const onChange = vi.fn();
      render(
        <TulipView
          tulip={tulip}
          width={200}
          colors={COLORS}
          selectedRoad={{ kind: 'roadOut' }}
          onChange={onChange}
        />,
      );
      const end = renderedGrabPoints()[0];

      act(() => {
        end?.position({ x: 40, y: 45 });
        end?.fire('dragend');
      });

      expect(onChange).toHaveBeenCalledWith(withRoadOutEnd(tulip, { x: 40, y: 45 }));
    });

    it('gives the edited road to onChange when its grab point is dropped', () => {
      const onChange = vi.fn();
      render(
        <TulipView
          tulip={tulip}
          width={200}
          colors={COLORS}
          selectedRoad={{ kind: 'road', index: 0 }}
          onChange={onChange}
        />,
      );
      const end = renderedGrabPoints()[1];

      act(() => {
        end?.position({ x: 40, y: 45 });
        end?.fire('dragend');
      });

      expect(onChange).toHaveBeenCalledWith(withRoadMoved(tulip, 0, 'end', { x: 40, y: 45 }));
    });
  });

  describe('adding a handle', () => {
    const tulip: Tulip = { ...defaultTulip(0), roads: [SIDE_ROAD] };

    /** Double-taps `road` at (70, 85) in canvas units, on a stage 200 pixels wide (scale 1). */
    function doubleTap(road: Konva.Line | undefined) {
      renderedStage().setPointersPositions(
        new MouseEvent('dblclick', { clientX: 70, clientY: 85 }),
      );
      road?.fire('dblclick');
    }

    it('adds one where the selected road is double-tapped', () => {
      const onChange = vi.fn();
      render(
        <TulipView
          tulip={tulip}
          width={200}
          colors={COLORS}
          selectedRoad={{ kind: 'road', index: 0 }}
          onChange={onChange}
        />,
      );

      doubleTap(renderedRoads()[0]);

      expect(onChange).toHaveBeenCalledExactlyOnceWith(
        withHandleAt(tulip, { kind: 'road', index: 0 }, { x: 70, y: 85 }),
      );
    });

    it('adds none to a road that is not selected, or without onChange', () => {
      const onChange = vi.fn();
      render(
        <TulipView
          tulip={tulip}
          width={200}
          colors={COLORS}
          selectedRoad={{ kind: 'roadOut' }}
          onChange={onChange}
        />,
      );
      doubleTap(renderedRoads()[0]);
      cleanup();
      render(
        <TulipView
          tulip={tulip}
          width={200}
          colors={COLORS}
          selectedRoad={{ kind: 'road', index: 0 }}
        />,
      );
      doubleTap(renderedRoads()[0]);

      expect(onChange).not.toHaveBeenCalled();
    });
  });

  it('removes a handle of the selected road when its grab point is double-tapped', () => {
    const curved: Road = { ...SIDE_ROAD, handles: [{ x: -30, y: -10 }] };
    const tulip: Tulip = { ...defaultTulip(0), roads: [curved] };
    const onChange = vi.fn();
    render(
      <TulipView
        tulip={tulip}
        width={200}
        colors={COLORS}
        selectedRoad={{ kind: 'road', index: 0 }}
        onChange={onChange}
      />,
    );
    // The grab points of the start and the end, then of the handle.
    const handle = renderedGrabPoints()[2];

    handle?.fire('dblclick');

    expect(onChange).toHaveBeenCalledExactlyOnceWith(
      removeHandle(tulip, { kind: 'road', index: 0 }, 0),
    );
  });

  describe('selecting a handle', () => {
    const curved: Road = { ...SIDE_ROAD, handles: [{ x: -30, y: -10 }] };
    const tulip: Tulip = { ...defaultTulip(0), roads: [curved] };

    /** Renders `tulip` with its side road selected, and returns the handle's grab point. */
    function renderSelected(onSelectHandle = vi.fn(), selectedHandle: number | null = null) {
      render(
        <TulipView
          tulip={tulip}
          width={200}
          colors={COLORS}
          selectedRoad={{ kind: 'road', index: 0 }}
          selectedHandle={selectedHandle}
          onSelectHandle={onSelectHandle}
          onChange={vi.fn()}
        />,
      );
      // The grab points of the start and the end, then of the handle.
      return renderedGrabPoints()[2];
    }

    it('selects a handle when its grab point is tapped', () => {
      const onSelectHandle = vi.fn();

      renderSelected(onSelectHandle)?.fire('tap');

      expect(onSelectHandle).toHaveBeenCalledExactlyOnceWith(0);
    });

    it('puts a ring around the selected handle', () => {
      const handle = renderSelected(vi.fn(), 0);

      expect(handle?.find('.selected-ring')).toHaveLength(1);
    });

    it('clears the selected handle when a handle is removed or added', () => {
      const onSelectHandle = vi.fn();
      const handle = renderSelected(onSelectHandle, 0);

      handle?.fire('dblclick');
      renderedStage().setPointersPositions(
        new MouseEvent('dblclick', { clientX: 50, clientY: 85 }),
      );
      renderedRoads()[0]?.fire('dblclick');

      expect(onSelectHandle.mock.calls).toEqual([[null], [null]]);
    });
  });
});
