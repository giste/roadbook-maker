// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * The size of a tulip's canvas, in canvas units, and where its junction is: the point where
 * its roads meet. The same as Roadbook Navigator and `.rn2` files, so a tulip looks the same
 * in both apps.
 */
export const TULIP_CANVAS = {
  width: 200,
  height: 135,
  junction: { x: 100, y: 85 },
} as const;

/**
 * A point on a tulip's canvas, in canvas units. It is not a geographic position (that is a
 * `GeoPoint`). As on a screen, x grows to the right and y grows downwards.
 *
 * The points of a {@link Road} are relative to the junction (see {@link TULIP_CANVAS}):
 * negative values are left of it and above it.
 */
export interface CanvasPoint {
  readonly x: number;
  readonly y: number;
}

/**
 * The kind of a {@link Road}, from the least to the most important. It decides how the road
 * is drawn (dashed, thin, double line, …).
 */
export type RoadType =
  'lowVisibilityTrack' | 'offTrack' | 'smallTrack' | 'track' | 'tarmacRoad' | 'dualCarriageway';

/**
 * A road drawn in a tulip: a line, or a curve when it has handles, from `start` to `end`.
 * Its points are relative to the junction.
 */
export interface Road {
  /** Where the road starts. Absent: at the junction, as most roads do. */
  readonly start?: CanvasPoint;
  /** Where the road ends. */
  readonly end: CanvasPoint;
  readonly type: RoadType;
  /**
   * The control points that bend the road between `start` and `end`, in order. Empty for a
   * straight road.
   */
  readonly handles: readonly CanvasPoint[];
}

/**
 * The way the rider follows through the junction: the road they arrive on, from the bottom
 * of the tulip, and the road they leave on. It is drawn on top of the other roads.
 */
export interface Track {
  readonly roadIn: Road;
  readonly roadOut: Road;
}

/**
 * The diagram of a waypoint: its {@link Track}, and the other roads at the junction that the
 * rider does not take. Icons and texts come later.
 */
export interface Tulip {
  readonly track: Track;
  readonly roads: readonly Road[];
}

/**
 * A road of a tulip that the user can select and change: its way out, or the road at `index` of
 * its other roads (`Tulip.roads`). The `kind` tells them apart (a discriminated union).
 */
export type RoadRef =
  { readonly kind: 'roadOut' } | { readonly kind: 'road'; readonly index: number };

/**
 * Where a road added to a tulip ends, relative to the junction: straight to the left, as long
 * as the way out usually is. The user then moves its ends where they need them.
 */
export const NEW_ROAD_END: CanvasPoint = { x: -60, y: 0 };

/**
 * A copy of `tulip` with one more road of type `type`: straight from the junction to
 * {@link NEW_ROAD_END}, the last of its other roads.
 */
export function addRoad(tulip: Tulip, type: RoadType): Tulip {
  const road: Road = { end: NEW_ROAD_END, type, handles: [] };
  return { ...tulip, roads: [...tulip.roads, road] };
}

/**
 * A copy of `tulip` where the road `ref` is of type `type`; the rest of it is kept. With no
 * road at the index `ref` gives, the copy has the same roads.
 */
export function setRoadType(tulip: Tulip, ref: RoadRef, type: RoadType): Tulip {
  if (ref.kind === 'roadOut') {
    return { ...tulip, track: { ...tulip.track, roadOut: { ...tulip.track.roadOut, type } } };
  }
  const roads = tulip.roads.map((road, i) => (i === ref.index ? { ...road, type } : road));
  return { ...tulip, roads };
}

/**
 * A copy of `tulip` without the road at `index` of its other roads. The roads after it move
 * down one place; the track is kept. With no road at `index`, the copy has the same roads.
 */
export function removeRoad(tulip: Tulip, index: number): Tulip {
  return { ...tulip, roads: tulip.roads.filter((_, i) => i !== index) };
}
