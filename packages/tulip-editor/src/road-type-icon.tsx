// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { RoadType } from '@roadbook-maker/core';
import type { SVGProps } from 'react';

import { DUAL_CARRIAGEWAY_WIDTH, EDGE_WIDTH, LINE_STYLES, TARMAC_WIDTH } from './road-styles';

/** The size of the icon, in its own units: 24, as the icons of `@tabler/icons-react`. */
const ICON_SIZE = 24;

/**
 * Canvas units per icon unit: three quarters, so the long and short dashes of a low visibility
 * track both fit in the icon.
 */
const ICON_SCALE = 0.75;

/**
 * Where the stretch of road starts and ends, in icon units, before it is turned: past the top
 * and the bottom, so that, turned 45°, it runs from corner to corner, long enough to show the
 * dashes of a low visibility track as long, short, long.
 */
const ROAD_TOP = -3;
const ROAD_BOTTOM = ICON_SIZE + 3;

/** The stretch of road is turned 45° about the centre, to run from bottom left to top right. */
const DIAGONAL = `rotate(45 ${String(ICON_SIZE / 2)} ${String(ICON_SIZE / 2)})`;

/** The middle of a stretch of road, before it is turned: upright through the centre. */
const CENTRE_LINE = { x1: ICON_SIZE / 2, y1: ROAD_BOTTOM, x2: ICON_SIZE / 2, y2: ROAD_TOP };

/** Width of the edges of a road with two, in icon units. */
const ICON_EDGE = EDGE_WIDTH * ICON_SCALE;

/** Opacity of a dual carriageway's centre line, as the ink's secondary colour has. */
const SECONDARY_OPACITY = 0.5;

/** Props of {@link RoadTypeIcon}: those of an `<svg>`, with the type of road to show. */
export interface RoadTypeIconProps extends Omit<SVGProps<SVGSVGElement>, 'type'> {
  /** The type of road it shows. */
  readonly type: RoadType;
}

/**
 * The icon of a type of road: a stretch of it from corner to corner, drawn as a tulip draws that
 * type (see `RoadShape`), at three quarters of its size. It is drawn in the current text colour
 * (`currentColor`), so it takes the colour of the button it is in, and it is 24 × 24 unless
 * `width` and `height`, or `style`, say otherwise. It is decorative (`aria-hidden`): the button
 * that holds it gives its name.
 */
export function RoadTypeIcon({ type, ...svgProps }: RoadTypeIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={ICON_SIZE}
      height={ICON_SIZE}
      viewBox={`0 0 ${String(ICON_SIZE)} ${String(ICON_SIZE)}`}
      fill="none"
      stroke="currentColor"
      strokeLinecap="butt"
      aria-hidden
      {...svgProps}
    >
      <g transform={DIAGONAL}>
        <RoadStretch type={type} />
      </g>
    </svg>
  );
}

/** The stretch of road an icon shows, in icon units. */
function RoadStretch({ type }: { readonly type: RoadType }) {
  switch (type) {
    case 'tarmacRoad':
      return <RoadEdges width={TARMAC_WIDTH} />;
    case 'dualCarriageway':
      return (
        <>
          <line {...CENTRE_LINE} strokeWidth={ICON_EDGE} strokeOpacity={SECONDARY_OPACITY} />
          <RoadEdges width={DUAL_CARRIAGEWAY_WIDTH} />
        </>
      );
    default: {
      const style = LINE_STYLES[type];
      return (
        <line
          {...CENTRE_LINE}
          strokeWidth={style.width * ICON_SCALE}
          strokeDasharray={style.dash?.map((length) => length * ICON_SCALE).join(' ')}
        />
      );
    }
  }
}

/**
 * The two edges of a road `width` canvas units wide, in icon units: two lines that run its whole
 * length, without the lines across its ends that a tulip draws, so the icon reads as a road.
 */
function RoadEdges({ width }: { readonly width: number }) {
  const half = (width * ICON_SCALE) / 2;
  return (
    <>
      {[-half, half].map((offset) => (
        <line
          key={offset}
          {...CENTRE_LINE}
          x1={CENTRE_LINE.x1 + offset}
          x2={CENTRE_LINE.x2 + offset}
          strokeWidth={ICON_EDGE}
        />
      ))}
    </>
  );
}
