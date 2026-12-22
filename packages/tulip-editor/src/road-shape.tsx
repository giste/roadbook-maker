// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Road } from '@roadbook-maker/core';
import { Line } from 'react-konva';

import { roadPoints } from './road-points';

/** Width of a road, in canvas units: Roadbook Navigator's ordinary track. */
const TRACK_WIDTH = 6;

/** Width of the area that catches the pointer along a road, in pixels on screen. */
const ROAD_HIT_WIDTH = 20;

/** Width of the halo under a selected road, in canvas units. */
const HALO_WIDTH = 3 * TRACK_WIDTH;

/** Opacity of the halo under a selected road, so the road on top shows through. */
const HALO_OPACITY = 0.35;

export interface RoadShapeProps {
  /** The road to draw. */
  readonly road: Road;
  /** Its colour, a CSS colour. */
  readonly color: string;
  /** The stage's scale, pixels per canvas unit, so the hit area keeps its size on screen. */
  readonly scale: number;
  /** Called when the user taps the road. Absent, the road does not listen to the pointer. */
  readonly onSelect?: () => void;
}

/**
 * One road of a tulip, as a Konva line in canvas units. With `onSelect`, tapping it selects
 * it: its hit area is wider than the line, so a thin road is easy to tap.
 *
 * For now every road is drawn as a plain track, and a road with handles as straight lines.
 */
export function RoadShape({ road, color, scale, onSelect }: RoadShapeProps) {
  return (
    <Line
      points={roadPoints(road)}
      stroke={color}
      strokeWidth={TRACK_WIDTH}
      lineCap="round"
      lineJoin="round"
      listening={onSelect !== undefined}
      hitStrokeWidth={ROAD_HIT_WIDTH / scale}
      onClick={onSelect}
      onTap={onSelect}
    />
  );
}

export interface RoadHaloProps {
  /** The selected road. */
  readonly road: Road;
  /** The halo's colour, a CSS colour. */
  readonly color: string;
}

/**
 * The halo under a selected road: the same line, wider and see-through. It does not listen to
 * the pointer. Named `halo`, so it can be told from the roads.
 */
export function RoadHalo({ road, color }: RoadHaloProps) {
  return (
    <Line
      name="halo"
      points={roadPoints(road)}
      stroke={color}
      strokeWidth={HALO_WIDTH}
      opacity={HALO_OPACITY}
      lineCap="round"
      lineJoin="round"
      listening={false}
    />
  );
}
