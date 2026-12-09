// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { distance } from '@turf/distance';

import type { GeoPoint } from './geo-point';

/**
 * The distance between two points along the Earth's surface, in metres (Turf's haversine
 * formula). Turf takes `[lon, lat]` positions, so the points are converted here.
 */
export function distanceInMetres(a: GeoPoint, b: GeoPoint): number {
  return distance([a.lon, a.lat], [b.lon, b.lat], { units: 'meters' });
}
