// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { type CanvasPoint, type Road, TULIP_CANVAS, type Tulip } from '@roadbook-maker/core';
import type { KonvaEventObject } from 'konva/lib/Node';
import { useState } from 'react';
import { Circle, Group, Layer, Line, Stage } from 'react-konva';

import { arrowHead } from './road-ends';
import { roadPoints } from './road-points';
import { type RoadEnd, withRoadMoved, withRoadOutEnd } from './tulip-edits';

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

/** Width of the area that catches the pointer along a road, in pixels on screen. */
const ROAD_HIT_WIDTH = 20;

/** Width of the halo under the selected road, in canvas units. */
const HALO_WIDTH = 3 * TRACK_WIDTH;

/** Opacity of the halo under the selected road, so the road on top shows through. */
const HALO_OPACITY = 0.35;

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

/**
 * A road of a tulip that the user can select: its way out, or the road at `index` of its other
 * roads. The `kind` tells them apart (a discriminated union).
 */
export type RoadRef =
  { readonly kind: 'roadOut' } | { readonly kind: 'road'; readonly index: number };

/** A grab point: one end of a road. The way out has only its end. */
interface GrabTarget {
  readonly road: RoadRef;
  readonly end: RoadEnd;
}

/** The grab point the user is dragging, and where it is now, in canvas units. */
interface Dragging {
  readonly target: GrabTarget;
  readonly point: CanvasPoint;
}

/** A copy of `tulip` where the grab point `target` is at `point`, in canvas units. */
function withGrabMoved(tulip: Tulip, { road, end }: GrabTarget, point: CanvasPoint): Tulip {
  return road.kind === 'roadOut'
    ? withRoadOutEnd(tulip, point)
    : withRoadMoved(tulip, road.index, end, point);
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
 *
 * For now every road is drawn as a plain track, and a road with handles as straight lines.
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
  const shown = dragging === null ? tulip : withGrabMoved(tulip, dragging.target, dragging.point);

  const scale = width / TULIP_CANVAS.width;
  const height = TULIP_CANVAS.height * scale;
  const { roadIn, roadOut } = shown.track;
  const { junction } = TULIP_CANVAS;
  const markEnd = { x: junction.x + JUNCTION_MARK_LENGTH, y: junction.y + JUNCTION_MARK_LENGTH };

  /** The road `ref` points to, as shown, or undefined if there is none. */
  const roadOf = (ref: RoadRef): Road | undefined =>
    ref.kind === 'roadOut' ? roadOut : shown.roads[ref.index];
  const selected = selectedRoad === null ? undefined : roadOf(selectedRoad);

  /**
   * One road as a Konva line, in canvas units, in `color`. With `ref`, tapping it selects it:
   * its hit area is wider than the line, so a thin road is easy to tap.
   */
  const roadLine = (road: Road, color: string, key: string, ref?: RoadRef) => (
    <Line
      key={key}
      points={roadPoints(road)}
      stroke={color}
      strokeWidth={TRACK_WIDTH}
      lineCap="round"
      lineJoin="round"
      listening={ref !== undefined && onSelectRoad !== undefined}
      hitStrokeWidth={ROAD_HIT_WIDTH / scale}
      onClick={() => {
        if (ref !== undefined) onSelectRoad?.(ref);
      }}
      onTap={() => {
        if (ref !== undefined) onSelectRoad?.(ref);
      }}
    />
  );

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
  const grabPoint = (target: GrabTarget, point: CanvasPoint) => (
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
        onChange?.(withGrabMoved(tulip, target, dropped));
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
        <Line
          points={[junction.x, junction.y, markEnd.x, markEnd.y]}
          stroke={colors.ink}
          strokeWidth={JUNCTION_MARK_WIDTH}
          listening={false}
        />
        <Circle
          x={markEnd.x}
          y={markEnd.y}
          radius={JUNCTION_MARK_DOT_RADIUS}
          fill={colors.ink}
          listening={false}
        />
        {selected !== undefined && (
          <Line
            name="halo"
            points={roadPoints(selected)}
            stroke={colors.track}
            strokeWidth={HALO_WIDTH}
            opacity={HALO_OPACITY}
            lineCap="round"
            lineJoin="round"
            listening={false}
          />
        )}
        {/* Roads have no ids, and their order is their drawing order, so the index is the key. */}
        {shown.roads.map((road, index) =>
          roadLine(road, colors.ink, `road-${String(index)}`, { kind: 'road', index }),
        )}
        {roadLine(roadIn, colors.track, 'road-in')}
        {roadLine(roadOut, colors.track, 'road-out', { kind: 'roadOut' })}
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

interface GrabPointProps {
  /** Where it is, in canvas units from the canvas's top-left corner. */
  readonly position: CanvasPoint;
  /** The stage's scale, pixels per canvas unit, so the grab point keeps its size on screen. */
  readonly scale: number;
  readonly fill: string;
  readonly stroke: string;
  /** Keeps the grab point where it may go, in pixels on the stage. */
  readonly dragBound: (point: CanvasPoint) => CanvasPoint;
  /** Called with its position, in canvas units, while it is dragged. */
  readonly onMove: (point: CanvasPoint) => void;
  /** Called with its position, in canvas units, when it is dropped. */
  readonly onDrop: (point: CanvasPoint) => void;
}

/**
 * A point the user can drag: a dot, with a bigger invisible area around it that catches the
 * pointer. Its sizes are pixels on screen, whatever the tulip's size. Konva gives its position
 * in canvas units, because the stage is scaled.
 */
function GrabPoint({ position, scale, fill, stroke, dragBound, onMove, onDrop }: GrabPointProps) {
  return (
    <Group
      x={position.x}
      y={position.y}
      draggable
      dragBoundFunc={dragBound}
      onDragMove={(event: KonvaEventObject<DragEvent>) => {
        onMove(event.target.position());
      }}
      onDragEnd={(event: KonvaEventObject<DragEvent>) => {
        onDrop(event.target.position());
      }}
    >
      {/* Invisible, but it catches the pointer: any fill does, even a transparent one. */}
      <Circle radius={GRAB_AREA_RADIUS / scale} fill="transparent" />
      <Circle
        radius={GRAB_POINT_RADIUS / scale}
        fill={fill}
        stroke={stroke}
        strokeWidth={2 / scale}
      />
    </Group>
  );
}
