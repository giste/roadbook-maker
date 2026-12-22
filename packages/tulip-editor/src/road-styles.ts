// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { RoadType } from '@roadbook-maker/core';

// How each type of road looks, in canvas units, as Roadbook Navigator draws it: the shapes on
// the canvas (RoadShape) and the icons of the road types (RoadTypeIcon) both follow it.

/** Width of a road, in canvas units: Roadbook Navigator's ordinary track. */
export const TRACK_WIDTH = 6;

/** Width of the narrower tracks, in canvas units: small, low visibility and off track. */
export const THIN_TRACK_WIDTH = 4;

/** Width of the edges of a tarmac road or dual carriageway, and of a dual carriageway's centre. */
export const EDGE_WIDTH = 2;

/** Width of a tarmac road, in canvas units: its edges are this far apart. */
export const TARMAC_WIDTH = 6;

/** Width of a dual carriageway, in canvas units: its edges are this far apart. */
export const DUAL_CARRIAGEWAY_WIDTH = 8;

/** The types of road drawn as one line; the others have two edges. */
export type SingleLineType = Exclude<RoadType, 'tarmacRoad' | 'dualCarriageway'>;

/** How a road drawn as one line looks: its width and, if it is dashed, its dash pattern. */
export interface LineStyle {
  readonly width: number;
  readonly dash?: readonly number[];
}

/** How each type of road drawn as one line looks, in canvas units, as in Roadbook Navigator. */
export const LINE_STYLES: Record<SingleLineType, LineStyle> = {
  lowVisibilityTrack: { width: THIN_TRACK_WIDTH, dash: [15, 5, 5, 5] },
  offTrack: { width: THIN_TRACK_WIDTH, dash: [5, 5] },
  smallTrack: { width: THIN_TRACK_WIDTH },
  track: { width: TRACK_WIDTH },
};
