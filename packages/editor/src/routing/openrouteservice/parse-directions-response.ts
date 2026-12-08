// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { err, type GeoPoint, geoPoint, ok, type Result } from '@roadbook-maker/core';

import type { RoutedPath, RoutingError } from '../routing-service';

/** Tells whether `value` is a plain object, so its properties can be read. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Tells whether `value` is an integer from 0 to `max`, both included. */
function isIndexUpTo(value: unknown, max: number): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;
}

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
 * Reads the body of an OpenRouteService directions response in GeoJSON
 * (`POST /v2/directions/{profile}/geojson`) into a {@link RoutedPath}.
 *
 * The body comes from outside, so nothing is assumed: every coordinate is checked with
 * `geoPoint`, and every control point index must point into the line, in order.
 *
 * @param body - The parsed JSON body, of unknown shape.
 * @param controlPointCount - How many control points were sent: the response must give
 *   the position of each of them on the line.
 * @returns The route, or a `serviceError` if the body is not a valid route.
 */
export function parseDirectionsResponse(
  body: unknown,
  controlPointCount: number,
): Result<RoutedPath, RoutingError> {
  const invalid = err({ kind: 'serviceError' } as const);

  // The route is the first feature: { features: [{ geometry, properties }] }.
  if (!isRecord(body) || !Array.isArray(body.features)) return invalid;
  const feature: unknown = body.features[0];
  if (!isRecord(feature) || !isRecord(feature.geometry) || !isRecord(feature.properties)) {
    return invalid;
  }

  // The line: { type: 'LineString', coordinates: [[lon, lat], …] }.
  const { geometry, properties } = feature;
  if (geometry.type !== 'LineString' || !Array.isArray(geometry.coordinates)) return invalid;
  const coordinates: GeoPoint[] = [];
  for (const position of geometry.coordinates) {
    const point = toGeoPoint(position);
    if (point === null) return invalid;
    coordinates.push(point);
  }
  if (coordinates.length === 0) return invalid;

  // Where each control point falls on the line: one index per control point, in order.
  const wayPoints: unknown = properties.way_points;
  if (!Array.isArray(wayPoints) || wayPoints.length !== controlPointCount) return invalid;
  const lastIndex = coordinates.length - 1;
  const controlPointIndices: number[] = [];
  for (const index of wayPoints) {
    if (!isIndexUpTo(index, lastIndex)) return invalid;
    const previous = controlPointIndices.at(-1);
    if (previous !== undefined && index < previous) return invalid;
    controlPointIndices.push(index);
  }

  return ok({ coordinates, controlPointIndices });
}
