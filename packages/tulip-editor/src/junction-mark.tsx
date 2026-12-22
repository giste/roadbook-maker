// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { TULIP_CANVAS } from '@roadbook-maker/core';
import { Circle, Line } from 'react-konva';

/** Length of the junction mark, down and to the right of the junction, in canvas units. */
const JUNCTION_MARK_LENGTH = 15;

/** Width of the junction mark's line, in canvas units. */
const JUNCTION_MARK_WIDTH = 2;

/** Radius of the dot at the end of the junction mark, in canvas units. */
const JUNCTION_MARK_DOT_RADIUS = 3;

export interface JunctionMarkProps {
  /** Its colour, a CSS colour. */
  readonly color: string;
}

/**
 * The junction mark, as Roadbook Navigator draws it: a short line from the junction down and
 * to the right, ending in a dot. In canvas units. It does not listen to the pointer.
 */
export function JunctionMark({ color }: JunctionMarkProps) {
  const { junction } = TULIP_CANVAS;
  const end = { x: junction.x + JUNCTION_MARK_LENGTH, y: junction.y + JUNCTION_MARK_LENGTH };
  return (
    <>
      <Line
        points={[junction.x, junction.y, end.x, end.y]}
        stroke={color}
        strokeWidth={JUNCTION_MARK_WIDTH}
        listening={false}
      />
      <Circle
        x={end.x}
        y={end.y}
        radius={JUNCTION_MARK_DOT_RADIUS}
        fill={color}
        listening={false}
      />
    </>
  );
}
