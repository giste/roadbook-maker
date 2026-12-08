// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { type GeoPoint, geoPoint } from '@roadbook-maker/core';

import { OpenRouteServiceRouting } from './openrouteservice-routing';

/**
 * Tests against the real OpenRouteService API. They run only when the ORS_API_KEY
 * environment variable holds a key, and are skipped otherwise, so normal runs and CI make
 * no network calls and use no quota:
 *
 *     ORS_API_KEY=your-key pnpm --filter @roadbook-maker/editor test
 *
 * Vitest gives every environment variable in `import.meta.env`.
 */
const envKey: unknown = import.meta.env.ORS_API_KEY;
const apiKey = typeof envKey === 'string' && envKey !== '' ? envKey : null;

/** Waits longer than the default 5 s: the request goes over the network. */
const TIMEOUT_MS = 20_000;

/** A GeoPoint for a test, which must be valid. */
function point(lon: number, lat: number): GeoPoint {
  const result = geoPoint({ lon, lat });
  if (!result.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return result.value;
}

describe.skipIf(apiKey === null)('OpenRouteServiceRouting against the real API', () => {
  it(
    'routes through Madrid: start, a point in between, and end',
    async () => {
      const routing = new OpenRouteServiceRouting({ apiKey: apiKey ?? '' });
      const result = await routing.route([
        point(-3.7038, 40.4168), // Puerta del Sol
        point(-3.6921, 40.4194), // Cibeles
        point(-3.6883, 40.4531), // Santiago Bernabéu
      ]);

      if (!result.ok) throw new Error(`Routing failed: ${result.error.kind}`);
      const { coordinates, controlPointIndices } = result.value;
      expect(coordinates.length).toBeGreaterThan(2);
      // One index per control point: the first at the start of the line, the last at its end.
      expect(controlPointIndices).toHaveLength(3);
      expect(controlPointIndices[0]).toBe(0);
      expect(controlPointIndices[2]).toBe(coordinates.length - 1);
    },
    TIMEOUT_MS,
  );

  it(
    'answers invalidKey to a wrong key',
    async () => {
      const routing = new OpenRouteServiceRouting({ apiKey: 'not-a-real-key' });
      const result = await routing.route([point(-3.7038, 40.4168), point(-3.6883, 40.4531)]);

      expect(result).toEqual({ ok: false, error: { kind: 'invalidKey' } });
    },
    TIMEOUT_MS,
  );
});
