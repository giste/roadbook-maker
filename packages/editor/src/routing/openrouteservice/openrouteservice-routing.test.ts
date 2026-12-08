// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it, vi } from 'vitest';

import { type GeoPoint, geoPoint } from '@roadbook-maker/core';

import type { ControlPoints } from '../routing-service';
import { OpenRouteServiceRouting } from './openrouteservice-routing';

/** A GeoPoint for a test, which must be valid. */
function point(lon: number, lat: number): GeoPoint {
  const result = geoPoint({ lon, lat });
  if (!result.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return result.value;
}

/** Start and end in Madrid. */
const CONTROL_POINTS: ControlPoints = [point(-3.7038, 40.4168), point(-3.6883, 40.4531)];

/** A successful directions response through the two control points. */
const ROUTE_BODY = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [
          [-3.7038, 40.4168],
          [-3.7, 40.42],
          [-3.6883, 40.4531],
        ],
      },
      properties: { way_points: [0, 2] },
    },
  ],
};

/** A fake `fetch` that answers every request with `body` as JSON and the given status. */
function fakeFetch(status: number, body: unknown) {
  return vi.fn<typeof fetch>(() => Promise.resolve(new Response(JSON.stringify(body), { status })));
}

describe('OpenRouteServiceRouting', () => {
  it('sends the control points as [lon, lat] with the key, to the car profile', async () => {
    const fetchMock = fakeFetch(200, ROUTE_BODY);
    await new OpenRouteServiceRouting({ apiKey: 'my-key', fetch: fetchMock }).route(CONTROL_POINTS);

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson',
      {
        method: 'POST',
        headers: { Authorization: 'my-key', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          coordinates: [
            [-3.7038, 40.4168],
            [-3.6883, 40.4531],
          ],
        }),
      },
    );
  });

  it('returns the route from a successful response', async () => {
    const routing = new OpenRouteServiceRouting({
      apiKey: 'key',
      fetch: fakeFetch(200, ROUTE_BODY),
    });

    expect(await routing.route(CONTROL_POINTS)).toEqual({
      ok: true,
      value: {
        coordinates: [
          { lon: -3.7038, lat: 40.4168 },
          { lon: -3.7, lat: 40.42 },
          { lon: -3.6883, lat: 40.4531 },
        ],
        controlPointIndices: [0, 2],
      },
    });
  });

  it('returns the mapped error from a failed response', async () => {
    const fetchMock = fakeFetch(403, { error: 'Access to this API has been disallowed' });
    const routing = new OpenRouteServiceRouting({ apiKey: 'wrong', fetch: fetchMock });

    expect(await routing.route(CONTROL_POINTS)).toEqual({
      ok: false,
      error: { kind: 'invalidKey' },
    });
  });

  it('returns a network error when there is no answer', async () => {
    const fetchMock = vi.fn<typeof fetch>(() => Promise.reject(new TypeError('Failed to fetch')));
    const routing = new OpenRouteServiceRouting({ apiKey: 'key', fetch: fetchMock });

    expect(await routing.route(CONTROL_POINTS)).toEqual({ ok: false, error: { kind: 'network' } });
  });

  it('returns a service error when a successful response is not JSON', async () => {
    const fetchMock = vi.fn<typeof fetch>(() =>
      Promise.resolve(new Response('<html>', { status: 200 })),
    );
    const routing = new OpenRouteServiceRouting({ apiKey: 'key', fetch: fetchMock });

    expect(await routing.route(CONTROL_POINTS)).toEqual({
      ok: false,
      error: { kind: 'serviceError' },
    });
  });
});
