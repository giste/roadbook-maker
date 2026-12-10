// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { err, type GeoPoint, geoPoint, ok, type Result } from '@roadbook-maker/core';

import type { RoutedPath, RoutingError } from '../routing-service';
import { isRecord } from './is-record';

/**
 * Builds a {@link GeoPoint} from a GeoJSON position, `[lon, lat]` or `[lon, lat, elevation]`.
 * The elevation, if any, is ignored for now.
 */
function toGeoPoint(position: unknown): GeoPoint | null {
  if (!Array.isArray(position) || position.length < 2) return null;
  const [lon, lat] = position as unknown[];
  if (typeof lon !== 'number' || typeof lat !== 'number') return null;
  const point = geoPoint({ lon, lat });
  return point.ok ? point.value : null;
}

/**
 * The OpenRouteService instruction types where a roadbook needs a waypoint: the turns,
 * entering a roundabout, a U-turn and keeping left or right at a fork. Left out: straight
 * on (6), leaving a roundabout (8, the waypoint is at its entry), the goal (10) and the
 * departure (11), since the ends of a segment are control points.
 */
const WAYPOINT_INSTRUCTION_TYPES: ReadonlySet<number> = new Set([
  0, // turn left
  1, // turn right
  2, // sharp left
  3, // sharp right
  4, // slight left
  5, // slight right
  7, // enter roundabout
  9, // U-turn
  12, // keep left
  13, // keep right
]);

/**
 * The indexes of the line where a step of the route needs a waypoint, in route order. Each
 * step's maneuver happens where it starts, the first of its `way_points`. A step that is not
 * as expected, or whose index is not a point of the line, is skipped: the route is still
 * good without it.
 *
 * @param properties - The route's properties: `{ segments: [{ steps: [{ type, way_points }] }] }`.
 * @param pointCount - How many points the line has.
 */
function readSuggestedWaypoints(properties: unknown, pointCount: number): number[] {
  if (!isRecord(properties) || !Array.isArray(properties.segments)) return [];
  const indexes: number[] = [];
  for (const segment of properties.segments) {
    if (!isRecord(segment) || !Array.isArray(segment.steps)) continue;
    for (const step of segment.steps) {
      if (!isRecord(step) || !Array.isArray(step.way_points)) continue;
      if (typeof step.type !== 'number' || !WAYPOINT_INSTRUCTION_TYPES.has(step.type)) continue;
      const index: unknown = step.way_points[0];
      if (typeof index !== 'number' || !Number.isInteger(index)) continue;
      if (index >= 0 && index < pointCount) indexes.push(index);
    }
  }
  return indexes;
}

/**
 * Reads the body of an OpenRouteService directions response in GeoJSON
 * (`POST /v2/directions/{profile}/geojson`) into a {@link RoutedPath}.
 *
 * The body comes from outside, so nothing is assumed: every coordinate is checked with
 * `geoPoint`.
 *
 * @param body - The parsed JSON body, of unknown shape.
 * @returns The route, or a `serviceError` if the body is not a valid route.
 */
export function parseDirectionsResponse(body: unknown): Result<RoutedPath, RoutingError> {
  const invalid = err({ kind: 'serviceError' } as const);

  // The route is the first feature: { features: [{ geometry, properties }] }.
  if (!isRecord(body) || !Array.isArray(body.features)) return invalid;
  const feature: unknown = body.features[0];
  if (!isRecord(feature) || !isRecord(feature.geometry)) return invalid;

  // The line: { type: 'LineString', coordinates: [[lon, lat], …] }.
  const { geometry } = feature;
  if (geometry.type !== 'LineString' || !Array.isArray(geometry.coordinates)) return invalid;
  const coordinates: GeoPoint[] = [];
  for (const position of geometry.coordinates) {
    const point = toGeoPoint(position);
    if (point === null) return invalid;
    coordinates.push(point);
  }
  if (coordinates.length === 0) return invalid;

  return ok({
    coordinates,
    suggestedWaypoints: readSuggestedWaypoints(feature.properties, coordinates.length),
  });
}
