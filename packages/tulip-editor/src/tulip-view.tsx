// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { type Road, TULIP_CANVAS, type Tulip } from '@roadbook-maker/core';
import { Circle, Layer, Line, Stage } from 'react-konva';

import { arrowHead } from './road-ends';
import { roadPoints } from './road-points';

/** Width of a road, in canvas units: Roadbook Navigator's ordinary track. */
const TRACK_WIDTH = 6;

/** Length of the junction mark, down and to the right of the junction, in canvas units. */
const JUNCTION_MARK_LENGTH = 15;

/** Width of the junction mark's line, in canvas units. */
const JUNCTION_MARK_WIDTH = 2;

/** Radius of the dot at the end of the junction mark, in canvas units. */
const JUNCTION_MARK_DOT_RADIUS = 3;

export interface TulipViewProps {
  /** The tulip to draw. */
  readonly tulip: Tulip;
  /** The width of the drawing, in pixels. The height keeps the canvas proportions. */
  readonly width: number;
  /** The colour of the roads, from the app's theme (a CSS colour). */
  readonly color: string;
}

/**
 * Draws a tulip, read-only, in the order Roadbook Navigator does: the junction mark (a short
 * line down and to the right of the junction, ending in a dot), its other roads, and on top of
 * them its track, the way in and the way out, which ends in an arrow head. The canvas, in canvas units (see `TULIP_CANVAS`), is
 * scaled to `width` pixels.
 *
 * For now every road is drawn as a plain track, and a road with handles as straight lines.
 */
export function TulipView({ tulip, width, color }: TulipViewProps) {
  const scale = width / TULIP_CANVAS.width;
  const { roadIn, roadOut } = tulip.track;
  const { junction } = TULIP_CANVAS;
  const markEnd = { x: junction.x + JUNCTION_MARK_LENGTH, y: junction.y + JUNCTION_MARK_LENGTH };

  /** One road as a Konva line, in canvas units. */
  const roadLine = (road: Road, key: string) => (
    <Line
      key={key}
      points={roadPoints(road)}
      stroke={color}
      strokeWidth={TRACK_WIDTH}
      lineCap="round"
      lineJoin="round"
    />
  );

  return (
    <Stage width={width} height={TULIP_CANVAS.height * scale} scaleX={scale} scaleY={scale}>
      {/* Read-only: the shapes need not listen to the pointer. */}
      <Layer listening={false}>
        <Line
          points={[junction.x, junction.y, markEnd.x, markEnd.y]}
          stroke={color}
          strokeWidth={JUNCTION_MARK_WIDTH}
        />
        <Circle x={markEnd.x} y={markEnd.y} radius={JUNCTION_MARK_DOT_RADIUS} fill={color} />
        {/* Roads have no ids, and their order is their drawing order, so the index is the key. */}
        {tulip.roads.map((road, index) => roadLine(road, `road-${String(index)}`))}
        {roadLine(roadIn, 'road-in')}
        {roadLine(roadOut, 'road-out')}
        <Line points={arrowHead(roadPoints(roadOut))} closed fill={color} />
      </Layer>
    </Stage>
  );
}
