// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { type ControlPoint, controlPointId } from './control-point';
import { type GeoPoint, geoPoint } from './geo-point';
import { EMPTY_ROUTE, type Route } from './route';
import { routeBounds } from './route-bounds';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const A: ControlPoint = { id: controlPointId('a'), position: at(-3.7, 40.4) };
const B: ControlPoint = { id: controlPointId('b'), position: at(-3.6, 40.5) };

describe('routeBounds', () => {
  it('has no box for an empty route', () => {
    expect(routeBounds(EMPTY_ROUTE)).toBeUndefined();
  });

  it('gives a box of no size for a route of one point', () => {
    const route: Route = { controlPoints: [A], segments: [] };

    expect(routeBounds(route)).toEqual({ west: -3.7, south: 40.4, east: -3.7, north: 40.4 });
  });

  it('holds the control points of a segment that needs routing', () => {
    const route: Route = {
      controlPoints: [B, A],
      segments: [{ geometry: null, keptWaypoints: [] }],
    };

    expect(routeBounds(route)).toEqual({ west: -3.7, south: 40.4, east: -3.6, north: 40.5 });
  });

  it('holds the points of a routed line that go beyond the control points', () => {
    const route: Route = {
      controlPoints: [A, B],
      segments: [
        {
          geometry: [
            { position: A.position },
            { position: at(-3.8, 40.45) },
            { position: at(-3.65, 40.6) },
            { position: B.position },
          ],
        },
      ],
    };

    expect(routeBounds(route)).toEqual({ west: -3.8, south: 40.4, east: -3.6, north: 40.6 });
  });
});
