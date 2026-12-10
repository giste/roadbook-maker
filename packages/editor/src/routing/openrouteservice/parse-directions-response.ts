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

  return ok({ coordinates, suggestedWaypoints: [] });
}
