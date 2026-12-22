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

/** A point of a tulip's canvas: `[x, y]` in whole canvas units, relative to the junction. */
export type CanvasPointV1 = readonly [number, number];

/** The kind of a road, which decides how it is drawn. */
export type RoadTypeV1 =
  'lowVisibilityTrack' | 'offTrack' | 'smallTrack' | 'track' | 'tarmacRoad' | 'dualCarriageway';

/** A road of a tulip. */
export interface RoadV1 {
  /** Absent: the road starts at the junction. */
  readonly start?: CanvasPointV1;
  readonly end: CanvasPointV1;
  readonly type: RoadTypeV1;
  /** The points the road passes through between its start and its end, in order. */
  readonly handles: readonly CanvasPointV1[];
}

/** The diagram of a waypoint: its track through the junction, and its other roads. */
export interface TulipV1 {
  readonly track: { readonly roadIn: RoadV1; readonly roadOut: RoadV1 };
  readonly roads: readonly RoadV1[];
}

/** A waypoint, as the editor keeps it. */
export interface WaypointV1 {
  readonly id: string;
  readonly status: 'proposed' | 'confirmed' | 'needsReview';
  /** True when the editor added it, at an end of the route. */
  readonly automatic: boolean;
  /** The tulip the user drew. Absent: the default tulip, made from the waypoint's turn. */
  readonly tulip?: TulipV1;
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
  /** The tulip to draw, drawn by the user or the default one, or null when the turn is unknown. */
  readonly tulip: TulipV1 | null;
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
