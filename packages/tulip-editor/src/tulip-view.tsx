// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { type CanvasPoint, type Road, TULIP_CANVAS, type Tulip } from '@roadbook-maker/core';
import type { KonvaEventObject } from 'konva/lib/Node';
import { useState } from 'react';
import { Layer, Line, Stage } from 'react-konva';

import { GrabPoint } from './grab-point';
import { JunctionMark } from './junction-mark';
import { arrowHead } from './road-ends';
import { roadPoints } from './road-points';
import { RoadHalo, RoadShape } from './road-shape';
import { type RoadEndRef, type RoadRef, withRoadEndMoved } from './tulip-edits';

/**
 * The colours a tulip is drawn with, as CSS colours from the app's theme: the package has no
 * theme of its own.
 */
export interface TulipColors {
  /** The ink: the junction mark and the other roads. */
  readonly ink: string;
  /** The track, the way in and the way out with its arrow, so the way to go stands out. */
  readonly track: string;
}

/** The end of a road the user is dragging, and where it is now, in canvas units. */
interface Dragging {
  readonly target: RoadEndRef;
  readonly point: CanvasPoint;
}

/** The point of the canvas where a road's point is, from the canvas's top-left corner. */
function onCanvas(point: CanvasPoint): CanvasPoint {
  const { junction } = TULIP_CANVAS;
  return { x: junction.x + point.x, y: junction.y + point.y };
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
   * Called with the edited tulip when the user drops a grab point. Given, the selected road
   * can be edited: it has a grab point on each end the user can move (the way out, only on its
   * end). Absent, the tulip is read-only.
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
 * the canvas.
 */
export function TulipView({
  tulip,
  width,
  colors,
  selectedRoad = null,
  onSelectRoad,
  onChange,
}: TulipViewProps) {
  // The grab point the user is dragging, and where; null when they are not dragging.
  const [dragging, setDragging] = useState<Dragging | null>(null);
  const shown =
    dragging === null ? tulip : withRoadEndMoved(tulip, dragging.target, dragging.point);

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

  /** A tap that reaches the stage itself missed every road: it clears the selection. */
  const handleStageTap = (event: KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (event.target === event.target.getStage()) onSelectRoad?.(null);
  };

  /** Konva gives and takes pixels on the stage here, not canvas units. */
  const insideCanvas = ({ x, y }: CanvasPoint) => ({
    x: Math.min(Math.max(x, 0), width),
    y: Math.min(Math.max(y, 0), height),
  });

  /** The grab point `target`, at `point` of its road, relative to the junction. */
  const grabPoint = (target: RoadEndRef, point: CanvasPoint) => (
    <GrabPoint
      key={target.end}
      position={onCanvas(point)}
      scale={scale}
      fill={colors.track}
      stroke={colors.ink}
      dragBound={insideCanvas}
      onMove={(moved) => {
        setDragging({ target, point: moved });
      }}
      onDrop={(dropped) => {
        setDragging(null);
        onChange?.(withRoadEndMoved(tulip, target, dropped));
      }}
    />
  );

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
            scale={scale}
            onSelect={selectHandler({ kind: 'road', index })}
          />
        ))}
        {/* The way in cannot be selected, for now. */}
        <RoadShape road={roadIn} color={colors.track} scale={scale} />
        <RoadShape
          road={roadOut}
          color={colors.track}
          scale={scale}
          onSelect={selectHandler({ kind: 'roadOut' })}
        />
        <Line
          points={arrowHead(roadPoints(roadOut))}
          closed
          fill={colors.track}
          listening={false}
        />
      </Layer>
      {onChange !== undefined && selectedRoad !== null && selected !== undefined && (
        <Layer>
          {selectedRoad.kind === 'road' &&
            grabPoint({ road: selectedRoad, end: 'start' }, selected.start ?? { x: 0, y: 0 })}
          {grabPoint({ road: selectedRoad, end: 'end' }, selected.end)}
        </Layer>
      )}
    </Stage>
  );
}
