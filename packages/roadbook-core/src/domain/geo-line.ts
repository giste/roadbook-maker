// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { nearestPointOnLine } from '@turf/nearest-point-on-line';

import { type GeoPoint, geoPoint } from './geo-point';

/** The place on a line nearest to a position, as {@link nearestOnLine} finds it. */
export interface NearestOnLine {
  /**
   * The stretch of the line where it is: the index of the stretch's first point. It lies
   * between that point and the next one, or on one of them.
   */
  readonly index: number;
  /** Where it is, on the line. */
  readonly position: GeoPoint;
  /** How far it is from the given position, in metres. */
  readonly distance: number;
}

/**
 * The place on `line` nearest to `position`: on one of its points, or between two of them
 * (Turf's `nearestPointOnLine`, which measures along the Earth's surface). Turf takes
 * `[lon, lat]` positions, so the points are converted here.
 *
 * @param line - The line's points, in order.
 * @param position - Any position, such as where the user clicked.
 * @returns The nearest place, or `undefined` if the line has fewer than two points.
 */
export function nearestOnLine(
  line: readonly GeoPoint[],
  position: GeoPoint,
): NearestOnLine | undefined {
  if (line.length < 2) return undefined;
  const nearest = nearestPointOnLine(
    { type: 'LineString', coordinates: line.map(({ lon, lat }) => [lon, lat]) },
    [position.lon, position.lat],
    { units: 'meters' },
  );
  const [lon, lat] = nearest.geometry.coordinates;
  // Turf always gives both; the check narrows them for the compiler.
  if (lon === undefined || lat === undefined) return undefined;
  const projected = geoPoint({ lon, lat });
  if (!projected.ok) return undefined;
  return {
    index: nearest.properties.segmentIndex,
    position: projected.value,
    distance: nearest.properties.pointDistance,
  };
}
