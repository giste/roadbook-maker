// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Road, RoadType } from '@roadbook-maker/core';
import { Line } from 'react-konva';

import { roadOutline } from './road-outline';
import { roadPoints } from './road-points';

/** Width of a road, in canvas units: Roadbook Navigator's ordinary track. */
const TRACK_WIDTH = 6;

/** Width of the narrower tracks, in canvas units: small, low visibility and off track. */
const THIN_TRACK_WIDTH = 4;

/** Width of the edges of a tarmac road or dual carriageway, and of a dual carriageway's centre. */
const EDGE_WIDTH = 2;

/** Width of a tarmac road, in canvas units: its edges are this far apart. */
const TARMAC_WIDTH = 6;

/** Width of a dual carriageway, in canvas units: its edges are this far apart. */
const DUAL_CARRIAGEWAY_WIDTH = 8;

/** The types of road drawn as one line; the others have two edges. */
type SingleLineType = Exclude<RoadType, 'tarmacRoad' | 'dualCarriageway'>;

/** How a road drawn as one line looks: its width and, if it is dashed, its dash pattern. */
interface LineStyle {
  readonly width: number;
  readonly dash?: readonly number[];
}

/** How each type of road drawn as one line looks, in canvas units, as in Roadbook Navigator. */
const LINE_STYLES: Record<SingleLineType, LineStyle> = {
  lowVisibilityTrack: { width: THIN_TRACK_WIDTH, dash: [15, 5, 5, 5] },
  offTrack: { width: THIN_TRACK_WIDTH, dash: [5, 5] },
  smallTrack: { width: THIN_TRACK_WIDTH },
  track: { width: TRACK_WIDTH },
};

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
  /** The colour of the centre line of a dual carriageway, a CSS colour. */
  readonly secondaryColor: string;
  /** The stage's scale, pixels per canvas unit, so the hit area keeps its size on screen. */
  readonly scale: number;
  /** Called when the user taps the road. Absent, the road does not listen to the pointer. */
  readonly onSelect?: () => void;
}

/**
 * One road of a tulip, in canvas units, in the style of its type, as Roadbook Navigator draws
 * it: square ends and sharp corners; thinner or dashed for the lesser tracks; a tarmac road as
 * its two edges, and a dual carriageway as its two edges with a centre line in
 * `secondaryColor`. With `onSelect`, tapping it selects it: its hit area is wider than the
 * line, so a thin road is easy to tap.
 *
 * For now a road with handles is drawn as straight lines.
 */
export function RoadShape({ road, color, secondaryColor, scale, onSelect }: RoadShapeProps) {
  const points = roadPoints(road);
  // What every line of the road shares: square ends, sharp corners, and the pointer.
  const common = {
    lineCap: 'butt',
    lineJoin: 'miter',
    listening: onSelect !== undefined,
    hitStrokeWidth: ROAD_HIT_WIDTH / scale,
    onClick: onSelect,
    onTap: onSelect,
  } as const;

  switch (road.type) {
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
          <Line {...common} points={points} stroke={secondaryColor} strokeWidth={EDGE_WIDTH} />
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
      const style = LINE_STYLES[road.type];
      return (
        <Line
          {...common}
          points={points}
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
