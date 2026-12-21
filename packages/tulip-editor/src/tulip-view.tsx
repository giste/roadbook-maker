// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { type CanvasPoint, type Road, TULIP_CANVAS, type Tulip } from '@roadbook-maker/core';
import type { KonvaEventObject } from 'konva/lib/Node';
import { useState } from 'react';
import { Circle, Group, Layer, Line, Stage } from 'react-konva';

import { arrowHead } from './road-ends';
import { roadPoints } from './road-points';
import { withRoadOutEnd } from './tulip-edits';

/** Width of a road, in canvas units: Roadbook Navigator's ordinary track. */
const TRACK_WIDTH = 6;

/** Length of the junction mark, down and to the right of the junction, in canvas units. */
const JUNCTION_MARK_LENGTH = 15;

/** Width of the junction mark's line, in canvas units. */
const JUNCTION_MARK_WIDTH = 2;

/** Radius of the dot at the end of the junction mark, in canvas units. */
const JUNCTION_MARK_DOT_RADIUS = 3;

/**
 * Radius of a grab point, in pixels on screen whatever the tulip's size, so it is as easy to
 * see in a small tulip as in a big one.
 */
const GRAB_POINT_RADIUS = 6;

/** Radius of the area that catches the pointer around a grab point, in pixels on screen. */
const GRAB_AREA_RADIUS = 14;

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

export interface TulipViewProps {
  /** The tulip to draw. */
  readonly tulip: Tulip;
  /** The width of the drawing, in pixels. The height keeps the canvas proportions. */
  readonly width: number;
  /** The colours to draw it with. */
  readonly colors: TulipColors;
  /**
   * Called with the edited tulip when the user drops a grab point. Given, the tulip can be
   * edited: the end of its way out has a grab point to drag. Absent, it is read-only.
   */
  readonly onChange?: (tulip: Tulip) => void;
}

/**
 * Draws a tulip in the order Roadbook Navigator does: the junction mark (a short
 * line down and to the right of the junction, ending in a dot), its other roads, and on top of
 * them its track, the way in and the way out, which ends in an arrow head. The canvas, in
 * canvas units (see `TULIP_CANVAS`), is scaled to `width` pixels.
 *
 * With `onChange`, the end of the way out has a grab point. While the user drags it, the way
 * out follows it; when they drop it, `onChange` gets the edited tulip. The grab point stays
 * inside the canvas.
 *
 * For now every road is drawn as a plain track, and a road with handles as straight lines.
 */
export function TulipView({ tulip, width, colors, onChange }: TulipViewProps) {
  // Where the grab point is while the user drags it, in canvas units; null when not dragging.
  const [dragged, setDragged] = useState<CanvasPoint | null>(null);
  const shown = dragged === null ? tulip : withRoadOutEnd(tulip, dragged);

  const scale = width / TULIP_CANVAS.width;
  const height = TULIP_CANVAS.height * scale;
  const { roadIn, roadOut } = shown.track;
  const { junction } = TULIP_CANVAS;
  const markEnd = { x: junction.x + JUNCTION_MARK_LENGTH, y: junction.y + JUNCTION_MARK_LENGTH };

  /** One road as a Konva line, in canvas units, in `color`. */
  const roadLine = (road: Road, color: string, key: string) => (
    <Line
      key={key}
      points={roadPoints(road)}
      stroke={color}
      strokeWidth={TRACK_WIDTH}
      lineCap="round"
      lineJoin="round"
    />
  );

  /** Konva gives the grab point's position in canvas units: the stage is scaled. */
  const handleDragMove = (event: KonvaEventObject<DragEvent>) => {
    setDragged(event.target.position());
  };
  const handleDragEnd = (event: KonvaEventObject<DragEvent>) => {
    setDragged(null);
    onChange?.(withRoadOutEnd(tulip, event.target.position()));
  };
  /** Keeps the grab point inside the canvas. Konva gives and takes pixels on the stage here. */
  const insideCanvas = ({ x, y }: { x: number; y: number }) => ({
    x: Math.min(Math.max(x, 0), width),
    y: Math.min(Math.max(y, 0), height),
  });

  return (
    <Stage width={width} height={height} scaleX={scale} scaleY={scale}>
      {/* The drawing does not listen to the pointer: only the grab points do. */}
      <Layer listening={false}>
        <Line
          points={[junction.x, junction.y, markEnd.x, markEnd.y]}
          stroke={colors.ink}
          strokeWidth={JUNCTION_MARK_WIDTH}
        />
        <Circle x={markEnd.x} y={markEnd.y} radius={JUNCTION_MARK_DOT_RADIUS} fill={colors.ink} />
        {/* Roads have no ids, and their order is their drawing order, so the index is the key. */}
        {shown.roads.map((road, index) => roadLine(road, colors.ink, `road-${String(index)}`))}
        {roadLine(roadIn, colors.track, 'road-in')}
        {roadLine(roadOut, colors.track, 'road-out')}
        <Line points={arrowHead(roadPoints(roadOut))} closed fill={colors.track} />
      </Layer>
      {onChange !== undefined && (
        <Layer>
          <Group
            x={junction.x + roadOut.end.x}
            y={junction.y + roadOut.end.y}
            draggable
            dragBoundFunc={insideCanvas}
            onDragMove={handleDragMove}
            onDragEnd={handleDragEnd}
          >
            {/* Invisible, but it catches the pointer: any fill does, even a transparent one. */}
            <Circle radius={GRAB_AREA_RADIUS / scale} fill="transparent" />
            <Circle
              radius={GRAB_POINT_RADIUS / scale}
              fill={colors.track}
              stroke={colors.ink}
              strokeWidth={2 / scale}
            />
          </Group>
        </Layer>
      )}
    </Stage>
  );
}
