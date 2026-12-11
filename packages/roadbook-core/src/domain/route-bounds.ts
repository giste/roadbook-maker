// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Route } from './route';

/** A box on the map, its edges in degrees: longitudes `west` to `east`, latitudes `south` to `north`. */
export interface GeoBounds {
  readonly west: number;
  readonly south: number;
  readonly east: number;
  readonly north: number;
}

/**
 * The smallest box that holds the whole route: its control points and every point of its
 * routed lines. A segment that needs routing is drawn straight between its control points,
 * so they already cover it.
 *
 * A route that crosses the antimeridian (longitude ±180°) gets a box around the rest of the
 * world instead; the app is used mainly in Spain, so this is not handled.
 *
 * @param route - The route.
 * @returns The box, or `undefined` for a route with no points. A route of one point gives a
 *   box of no size, at that point.
 */
export function routeBounds(route: Route): GeoBounds | undefined {
  const positions = [
    ...route.controlPoints.map(({ position }) => position),
    ...route.segments.flatMap(({ geometry }) =>
      geometry === null ? [] : geometry.map(({ position }) => position),
    ),
  ];
  if (positions.length === 0) return undefined;
  const lons = positions.map(({ lon }) => lon);
  const lats = positions.map(({ lat }) => lat);
  return {
    west: Math.min(...lons),
    south: Math.min(...lats),
    east: Math.max(...lons),
    north: Math.max(...lats),
  };
}
