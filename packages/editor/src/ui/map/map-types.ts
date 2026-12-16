// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { GeoPoint } from '@roadbook-maker/core';

/**
 * How an emphasized marker or point is drawn, besides being emphasized:
 * - `tentative`: hollow, for one that is not decided yet.
 * - `attention`: in the warning color, for one the user should check.
 */
export type MapVariant = 'tentative' | 'attention';

/** A marker drawn on the map, identified by `id`. */
export interface MapMarker {
  readonly id: string;
  readonly position: GeoPoint;
  /** A short text shown inside the marker, such as its number. */
  readonly label?: string;
  /** Drawn as a rounded square instead of a circle, for markers that matter more. */
  readonly emphasized?: boolean;
  /** How it is drawn if it is emphasized; ignored otherwise. */
  readonly variant?: MapVariant;
}

/** A line drawn on the map, identified by `id`. */
export interface MapLine {
  readonly id: string;
  /** Its points, in order. */
  readonly coordinates: readonly GeoPoint[];
  /** Drawn dashed and thinner, for example for a line that is not final yet. */
  readonly dashed?: boolean;
}

/**
 * A small point drawn on the map, identified by `id`, shown only when zoomed in unless it is
 * emphasized.
 */
export interface MapPoint {
  readonly id: string;
  readonly position: GeoPoint;
  /** Drawn filled, over the others and at every zoom, for points that matter more. */
  readonly emphasized?: boolean;
  /** How it is drawn if it is emphasized; ignored otherwise. */
  readonly variant?: MapVariant;
}
