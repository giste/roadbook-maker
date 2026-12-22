// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { CanvasPoint, Road, RoadType } from '@roadbook-maker/core';
import type { KonvaEventObject } from 'konva/lib/Node';
import { Line } from 'react-konva';

import { arrowHead, endBar } from './road-ends';
import { roadOutline } from './road-outline';
import { roadPoints } from './road-points';
import {
  DUAL_CARRIAGEWAY_WIDTH,
  EDGE_WIDTH,
  LINE_STYLES,
  TARMAC_WIDTH,
  TRACK_WIDTH,
} from './road-styles';
import { smoothLine } from './smooth-line';

/** Width of the area that catches the pointer along a road, in pixels on screen. */
const ROAD_HIT_WIDTH = 20;

/** Width of the halo under a selected road, in canvas units. */
const HALO_WIDTH = 3 * TRACK_WIDTH;

/** Opacity of the halo under a selected road, so the road on top shows through. */
const HALO_OPACITY = 0.35;

/**
 * How the end of a road is marked, as in Roadbook Navigator: the way out ends in an arrow head,
 * the roads the rider does not take in a bar across, and the way in with nothing.
 */
export type EndMark = 'none' | 'arrow' | 'bar';

export interface RoadShapeProps {
  /** The road to draw. */
  readonly road: Road;
  /** Its colour, a CSS colour. */
  readonly color: string;
  /** The colour of the centre line of a dual carriageway, a CSS colour. */
  readonly secondaryColor: string;
  /** How its end is marked. */
  readonly endMark: EndMark;
  /** The stage's scale, pixels per canvas unit, so the hit area keeps its size on screen. */
  readonly scale: number;
  /** Called when the user taps the road. Absent, the road does not listen to the pointer. */
  readonly onSelect?: () => void;
  /** Called with where the user double-taps the road, in canvas units. */
  readonly onDoubleTap?: (point: CanvasPoint) => void;
}

/**
 * One road of a tulip, in canvas units, in the style of its type, as Roadbook Navigator draws
 * it: square ends and sharp corners; thinner or dashed for the lesser tracks; a tarmac road as
 * its two edges, and a dual carriageway as its two edges with a centre line in
 * `secondaryColor`. Its end is marked with `endMark`, in its colour. With `onSelect`, tapping it,
 * or its end mark, selects it: its hit area is wider than the line, so a thin road is easy to
 * tap. With `onDoubleTap`, double-tapping it tells where.
 *
 * A road with handles is drawn along a smooth line through them, as `smoothLine` gives it.
 */
export function RoadShape({
  road,
  color,
  secondaryColor,
  endMark,
  scale,
  onSelect,
  onDoubleTap,
}: RoadShapeProps) {
  const points = smoothLine(roadPoints(road));
  /** Konva gives the pointer in pixels; relative to the scaled stage, it is in canvas units. */
  const handleDoubleTap =
    onDoubleTap &&
    ((event: KonvaEventObject<MouseEvent | TouchEvent>) => {
      const point = event.target.getStage()?.getRelativePointerPosition();
      if (point) onDoubleTap(point);
    });
  const common: CommonLineProps = {
    lineCap: 'butt',
    lineJoin: 'miter',
    listening: onSelect !== undefined || onDoubleTap !== undefined,
    hitStrokeWidth: ROAD_HIT_WIDTH / scale,
    onClick: onSelect,
    onTap: onSelect,
    onDblClick: handleDoubleTap,
    onDblTap: handleDoubleTap,
  };

  return (
    <>
      <RoadLines
        type={road.type}
        points={points}
        color={color}
        secondaryColor={secondaryColor}
        common={common}
      />
      {endMark === 'arrow' && <Line {...common} points={arrowHead(points)} closed fill={color} />}
      {endMark === 'bar' && (
        <Line
          {...common}
          name="end-bar"
          points={endBar(points)}
          stroke={color}
          strokeWidth={EDGE_WIDTH}
        />
      )}
    </>
  );
}

/** What every line of a road shares: square ends, sharp corners, and the pointer. */
interface CommonLineProps {
  readonly lineCap: 'butt';
  readonly lineJoin: 'miter';
  readonly listening: boolean;
  readonly hitStrokeWidth: number;
  readonly onClick: (() => void) | undefined;
  readonly onTap: (() => void) | undefined;
  readonly onDblClick: ((event: KonvaEventObject<MouseEvent>) => void) | undefined;
  readonly onDblTap: ((event: KonvaEventObject<TouchEvent>) => void) | undefined;
}

interface RoadLinesProps {
  /** The type of the road, which decides how its lines look. */
  readonly type: RoadType;
  /** The line the road is drawn along, as `smoothLine` gives it. */
  readonly points: readonly number[];
  readonly color: string;
  readonly secondaryColor: string;
  readonly common: CommonLineProps;
}

/** The lines of a road, without its end mark, in the style of its type. */
function RoadLines({ type, points, color, secondaryColor, common }: RoadLinesProps) {
  switch (type) {
    case 'tarmacRoad':
      return (
        <Line
          {...common}
          points={roadOutline(points, TARMAC_WIDTH)}
          closed
          stroke={color}
          strokeWidth={EDGE_WIDTH}
        />
      );
    case 'dualCarriageway':
      return (
        <>
          <Line {...common} points={[...points]} stroke={secondaryColor} strokeWidth={EDGE_WIDTH} />
          <Line
            {...common}
            points={roadOutline(points, DUAL_CARRIAGEWAY_WIDTH)}
            closed
            stroke={color}
            strokeWidth={EDGE_WIDTH}
          />
        </>
      );
    default: {
      const style = LINE_STYLES[type];
      return (
        <Line
          {...common}
          points={[...points]}
          stroke={color}
          strokeWidth={style.width}
          dash={style.dash === undefined ? undefined : [...style.dash]}
        />
      );
    }
  }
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
      points={smoothLine(roadPoints(road))}
      stroke={color}
      strokeWidth={HALO_WIDTH}
      opacity={HALO_OPACITY}
      lineCap="round"
      lineJoin="round"
      listening={false}
    />
  );
}
