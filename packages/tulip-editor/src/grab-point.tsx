// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { CanvasPoint } from '@roadbook-maker/core';
import type { KonvaEventObject } from 'konva/lib/Node';
import { Circle, Group } from 'react-konva';

/**
 * Radius of a grab point, in pixels on screen whatever the tulip's size, so it is as easy to
 * see in a small tulip as in a big one.
 */
const GRAB_POINT_RADIUS = 6;

/** Radius of the area that catches the pointer around a grab point, in pixels on screen. */
const GRAB_AREA_RADIUS = 14;

/** Width of the grab point's outline, in pixels on screen. */
const GRAB_POINT_OUTLINE = 2;

/** Radius of the ring around a selected grab point, in pixels on screen. */
const SELECTED_RING_RADIUS = 10;

export interface GrabPointProps {
  /** Where it is, in canvas units from the canvas's top-left corner. */
  readonly position: CanvasPoint;
  /** The stage's scale, pixels per canvas unit, so the grab point keeps its size on screen. */
  readonly scale: number;
  /** The colour of the dot, a CSS colour. */
  readonly fill: string;
  /** The colour of its outline, a CSS colour. */
  readonly stroke: string;
  /** Keeps the grab point where it may go, in pixels on the stage. */
  readonly dragBound: (point: CanvasPoint) => CanvasPoint;
  /** Called with its position, in canvas units, while it is dragged. */
  readonly onMove: (point: CanvasPoint) => void;
  /** Called with its position, in canvas units, when it is dropped. */
  readonly onDrop: (point: CanvasPoint) => void;
  /** Called when it is tapped. */
  readonly onTap?: () => void;
  /** Called when it is double-tapped. */
  readonly onDoubleTap?: () => void;
  /** Whether it is selected: it has a ring around it, in the colour of its outline. */
  readonly selected?: boolean;
}

/**
 * A point the user can drag: a dot, with a bigger invisible area around it that catches the
 * pointer. Its sizes are pixels on screen, whatever the tulip's size. Konva gives its position
 * in canvas units, because the stage is scaled.
 */
export function GrabPoint({
  position,
  scale,
  fill,
  stroke,
  dragBound,
  onMove,
  onDrop,
  onTap,
  onDoubleTap,
  selected = false,
}: GrabPointProps) {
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
      onClick={onTap}
      onTap={onTap}
      onDblClick={onDoubleTap}
      onDblTap={onDoubleTap}
    >
      {/* Invisible, but it catches the pointer: any fill does, even a transparent one. */}
      <Circle radius={GRAB_AREA_RADIUS / scale} fill="transparent" />
      <Circle
        radius={GRAB_POINT_RADIUS / scale}
        fill={fill}
        stroke={stroke}
        strokeWidth={GRAB_POINT_OUTLINE / scale}
      />
      {selected && (
        <Circle
          name="selected-ring"
          radius={SELECTED_RING_RADIUS / scale}
          stroke={stroke}
          strokeWidth={GRAB_POINT_OUTLINE / scale}
          listening={false}
        />
      )}
    </Group>
  );
}
