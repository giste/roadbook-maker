// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  type CanvasPoint,
  removeHandle,
  type Road,
  type RoadRef,
  TULIP_CANVAS,
  type Tulip,
} from '@roadbook-maker/core';
import type { KonvaEventObject } from 'konva/lib/Node';
import { Layer, Stage } from 'react-konva';

import { JunctionMark } from './junction-mark';
import { RoadGrabPoints } from './road-grab-points';
import { RoadHalo, RoadShape } from './road-shape';
import { withHandleAt } from './tulip-edits';
import { useDragPreview } from './use-drag-preview';

/**
 * The colours a tulip is drawn with, as CSS colours from the app's theme: the package has no
 * theme of its own.
 */
export interface TulipColors {
  /** The ink: the junction mark and the other roads. */
  readonly ink: string;
  /** The track, the way in and the way out with its arrow, so the way to go stands out. */
  readonly track: string;
  /** The centre line of a dual carriageway among the other roads, drawn on the ink. */
  readonly inkSecondary: string;
  /** The centre line of a dual carriageway on the track, drawn on the track colour. */
  readonly trackSecondary: string;
}

export interface TulipViewProps {
  /** The tulip to draw. */
  readonly tulip: Tulip;
  /** The width of the drawing, in pixels. The height keeps the canvas proportions. */
  readonly width: number;
  /** The colours to draw it with. */
  readonly colors: TulipColors;
  /** The selected road, highlighted. Absent or null: none. */
  readonly selectedRoad?: RoadRef | null;
  /**
   * Called with the road the user taps, or null when they tap elsewhere on the canvas. Given,
   * the way out and the other roads can be selected; the way in cannot, for now.
   */
  readonly onSelectRoad?: (road: RoadRef | null) => void;
  /**
   * The index of the selected handle of the selected road, with a ring around its grab point.
   * Absent or null: none.
   */
  readonly selectedHandle?: number | null;
  /**
   * Called with the index of the handle the user taps, or null when a handle is added or
   * removed, since the indices of the others change.
   */
  readonly onSelectHandle?: (handle: number | null) => void;
  /**
   * Called with the edited tulip when the user drops a grab point. Given, the selected road
   * can be edited: it has a grab point on each end the user can move (the way out, only on its
   * end) and on each of its handles. Absent, the tulip is read-only.
   */
  readonly onChange?: (tulip: Tulip) => void;
}

/**
 * Draws a tulip in the order Roadbook Navigator does: the junction mark (a short
 * line down and to the right of the junction, ending in a dot), its other roads, and on top of
 * them its track, the way in and the way out, which ends in an arrow head. The canvas, in
 * canvas units (see `TULIP_CANVAS`), is scaled to `width` pixels.
 *
 * It is controlled: the app keeps which road is selected (`selectedRoad`), so controls outside
 * the canvas can act on it, and changes it when `onSelectRoad` says. The selected road has a
 * halo under it. With `onChange`, it also has grab points; while the user drags one, the road
 * follows it, and when they drop it, `onChange` gets the edited tulip. Grab points stay inside
 * the canvas. Double-tapping the selected road adds a handle there; tapping a handle selects it
 * (`selectedHandle`, `onSelectHandle`), and double-tapping it removes it.
 */
export function TulipView({
  tulip,
  width,
  colors,
  selectedRoad = null,
  onSelectRoad,
  selectedHandle = null,
  onSelectHandle,
  onChange,
}: TulipViewProps) {
  const { shown, move, drop } = useDragPreview(tulip, onChange);

  const scale = width / TULIP_CANVAS.width;
  const height = TULIP_CANVAS.height * scale;
  const { roadIn, roadOut } = shown.track;

  /** The road `ref` points to, as shown, or undefined if there is none. */
  const roadOf = (ref: RoadRef): Road | undefined =>
    ref.kind === 'roadOut' ? roadOut : shown.roads[ref.index];
  const selected = selectedRoad === null ? undefined : roadOf(selectedRoad);

  /** What tapping the road `ref` does: select it, when the tulip lets the user select roads. */
  const selectHandler = (ref: RoadRef) =>
    onSelectRoad === undefined
      ? undefined
      : () => {
          onSelectRoad(ref);
        };

  /**
   * What double-tapping the road `ref` does: add a handle there, when it is the selected road
   * and the tulip can be edited.
   */
  const addHandleHandler = (ref: RoadRef) =>
    onChange === undefined || !isSameRoad(selectedRoad, ref)
      ? undefined
      : (point: CanvasPoint) => {
          onChange(withHandleAt(tulip, ref, point));
          onSelectHandle?.(null);
        };

  /** A tap that reaches the stage itself missed every road: it clears the selection. */
  const handleStageTap = (event: KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (event.target === event.target.getStage()) onSelectRoad?.(null);
  };

  /** Konva gives and takes pixels on the stage here, not canvas units. */
  const insideCanvas = ({ x, y }: CanvasPoint) => ({
    x: Math.min(Math.max(x, 0), width),
    y: Math.min(Math.max(y, 0), height),
  });

  return (
    <Stage
      width={width}
      height={height}
      scaleX={scale}
      scaleY={scale}
      onClick={handleStageTap}
      onTap={handleStageTap}
    >
      {/* Only the roads that can be selected listen to the pointer, and the grab points. */}
      <Layer>
        <JunctionMark color={colors.ink} />
        {selected !== undefined && <RoadHalo road={selected} color={colors.track} />}
        {/* Roads have no ids, and their order is their drawing order, so the index is the key. */}
        {shown.roads.map((road, index) => (
          <RoadShape
            key={`road-${String(index)}`}
            road={road}
            color={colors.ink}
            secondaryColor={colors.inkSecondary}
            endMark="bar"
            scale={scale}
            onSelect={selectHandler({ kind: 'road', index })}
            onDoubleTap={addHandleHandler({ kind: 'road', index })}
          />
        ))}
        {/* The way in cannot be selected, for now. */}
        <RoadShape
          road={roadIn}
          color={colors.track}
          secondaryColor={colors.trackSecondary}
          endMark="none"
          scale={scale}
        />
        <RoadShape
          road={roadOut}
          color={colors.track}
          secondaryColor={colors.trackSecondary}
          endMark="arrow"
          scale={scale}
          onSelect={selectHandler({ kind: 'roadOut' })}
          onDoubleTap={addHandleHandler({ kind: 'roadOut' })}
        />
      </Layer>
      {onChange !== undefined && selectedRoad !== null && selected !== undefined && (
        <Layer>
          <RoadGrabPoints
            road={selected}
            roadRef={selectedRoad}
            scale={scale}
            fill={colors.track}
            stroke={colors.ink}
            dragBound={insideCanvas}
            onMove={move}
            onDrop={drop}
            selectedHandle={selectedHandle}
            onSelectHandle={onSelectHandle}
            onRemoveHandle={({ road, handle }) => {
              onChange(removeHandle(tulip, road, handle));
              onSelectHandle?.(null);
            }}
          />
        </Layer>
      )}
    </Stage>
  );
}

/** Whether `a` and `b` point to the same road. */
function isSameRoad(a: RoadRef | null, b: RoadRef): boolean {
  if (a === null || a.kind !== b.kind) return false;
  return a.kind === 'roadOut' || (b.kind === 'road' && a.index === b.index);
}
