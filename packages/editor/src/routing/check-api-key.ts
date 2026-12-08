// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { type GeoPoint, geoPoint } from '@roadbook-maker/core';

import type { ControlPoints, RoutingService } from './routing-service';

/**
 * What checking an API key found out. The settings form saves the key in every case but
 * `invalidKey`.
 */
export type KeyCheck =
  /** The service accepted the key. */
  | 'valid'
  /** The service rejected the key. */
  | 'invalidKey'
  /** The key is valid, but its request limit has been reached for now. */
  | 'quotaExceeded'
  /** The key could not be checked: the service could not be reached, or it failed. */
  | 'unchecked';

/** A point for {@link TEST_ROUTE}, whose values are known to be valid. */
function fixedPoint(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  // The values are written below, so this can only fail through a programming error.
  if (!point.ok) throw new Error(`Invalid fixed point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

/** A short route that any provider can compute: two points in the centre of Madrid. */
const TEST_ROUTE: ControlPoints = [fixedPoint(-3.7038, 40.4168), fixedPoint(-3.6921, 40.4194)];

/**
 * Checks the API key of a routing service by asking it for a short route. It costs one
 * request from the key's quota.
 *
 * @param service - A routing service created with the key to check.
 * @returns What the check found out. It never rejects, as {@link RoutingService.route}.
 */
export async function checkApiKey(service: RoutingService): Promise<KeyCheck> {
  const result = await service.route(TEST_ROUTE);
  if (result.ok) return 'valid';
  switch (result.error.kind) {
    case 'invalidKey':
      return 'invalidKey';
    case 'quotaExceeded':
      return 'quotaExceeded';
    // The service accepted the key and answered: the key is valid.
    case 'noRouteFound':
      return 'valid';
    case 'network':
    case 'serviceError':
      return 'unchecked';
  }
}
