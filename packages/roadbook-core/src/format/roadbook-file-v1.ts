// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * The roadbook file of format version 1, as TypeScript types: what `JSON.parse` gives for a file
 * that its JSON Schema (`roadbookSchemaV1` of `@roadbook-maker/format`) accepts. They mirror the
 * schema by hand: change both together.
 *
 * These are data transfer objects (DTOs): plain JSON, separate from the domain types, so that
 * changing the domain never changes the format by accident.
 *
 * @module
 */

/** A position: `[longitude, latitude]` in degrees, with an optional elevation in metres. */
export type PositionV1 = readonly [number, number] | readonly [number, number, number];

/** A waypoint, as the editor keeps it. */
export interface WaypointV1 {
  readonly id: string;
  readonly status: 'proposed' | 'confirmed' | 'needsReview';
  /** True when the editor added it, at an end of the route. */
  readonly automatic: boolean;
}

/** A control point, with its waypoint if it has one. */
export interface ControlPointV1 {
  readonly id: string;
  readonly position: PositionV1;
  readonly waypoint?: WaypointV1;
}

/** A routed segment: its line, and the waypoints on the line's inner points. */
export interface RoutedSegmentV1 {
  readonly mode: 'routed';
  readonly geometry: readonly PositionV1[];
  /** `index` is the index of the point in `geometry`. */
  readonly waypoints: readonly { readonly index: number; readonly waypoint: WaypointV1 }[];
}

/** A segment that needs routing, with the waypoints it keeps for its new line. */
export interface PendingSegmentV1 {
  readonly mode: 'routed';
  readonly geometry: null;
  readonly keptWaypoints: readonly {
    readonly position: PositionV1;
    readonly waypoint: WaypointV1;
  }[];
}

/** A waypoint with its precomputed distances, for apps that only read the roadbook. */
export interface WaypointEntryV1 {
  /** 1, 2, 3… in route order. */
  readonly number: number;
  readonly id: string;
  readonly position: PositionV1;
  /** Metres from the start, or null when unknown. */
  readonly total: number | null;
  /** Metres from the previous waypoint, or null when unknown. */
  readonly fromPrevious: number | null;
}

/** A whole roadbook file of format version 1. */
export interface RoadbookFileV1 {
  readonly version: 1;
  readonly route: {
    readonly controlPoints: readonly ControlPointV1[];
    readonly segments: readonly (RoutedSegmentV1 | PendingSegmentV1)[];
  };
  readonly waypoints: readonly WaypointEntryV1[];
}
