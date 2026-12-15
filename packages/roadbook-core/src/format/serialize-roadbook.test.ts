// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { routedRoadbookV1 } from '@roadbook-maker/format';
import { describe, expect, it } from 'vitest';

import { controlPointId } from '../domain/control-point';
import { EMPTY_ROUTE, type Route } from '../domain/route';
import { createWaypoint, waypointId } from '../domain/waypoint';
import { at, ROUTED_ROUTE } from './fixture-routes';
import { serializeRoute } from './serialize-roadbook';
import { isRoadbookFileV1 } from './validate-roadbook-file';

const [firstSegment] = ROUTED_ROUTE.segments;

/** The parsed JSON of the route's file. */
function saved(route: Route): unknown {
  return JSON.parse(serializeRoute(route));
}

describe('serializeRoute', () => {
  it('gives the fixture for its route', () => {
    expect(saved(ROUTED_ROUTE)).toEqual(routedRoadbookV1);
  });

  it('gives a file that the schema accepts', () => {
    expect(isRoadbookFileV1(saved(ROUTED_ROUTE))).toBe(true);
  });

  it('saves an empty route', () => {
    expect(saved(EMPTY_ROUTE)).toEqual({
      version: 1,
      route: { controlPoints: [], segments: [] },
      waypoints: [],
    });
  });

  it('saves a segment that needs routing with the waypoints it keeps, and unknown distances', () => {
    const kept = createWaypoint(waypointId('6c0ef176-ce5a-4a6d-bf27-84848c92215a'));
    const route: Route = {
      ...ROUTED_ROUTE,
      segments: [
        { geometry: null, keptWaypoints: [{ waypoint: kept, position: at(-2.1254, 40.0731) }] },
        ...ROUTED_ROUTE.segments.slice(1),
      ],
    };
    const file = saved(route);

    expect(file).toMatchObject({
      route: {
        segments: [
          {
            mode: 'routed',
            geometry: null,
            keptWaypoints: [
              {
                position: [-2.1254, 40.0731],
                waypoint: { id: kept.id, status: 'confirmed', automatic: false },
              },
            ],
          },
          {},
        ],
      },
      // The kept waypoint is not on the route until the segment is routed again. After the
      // segment, totals are unknown, and so is the distance across it (waypoint 2); further
      // on, the distance from the previous waypoint is the distance walked, rounded down.
      waypoints: [
        { number: 1, total: 0, fromPrevious: 0 },
        { number: 2, total: null, fromPrevious: null },
        { number: 3, total: null, fromPrevious: 300 },
        { number: 4, total: null, fromPrevious: 290 },
      ],
    });
    expect(isRoadbookFileV1(file)).toBe(true);
  });

  it('saves a control point without a waypoint without the field', () => {
    const point = {
      id: controlPointId('4ac319eb-a1f7-4c14-853f-31d4026b34ea'),
      position: at(1, 2),
    };
    const file = saved({ controlPoints: [point], segments: [] });

    expect(file).toEqual({
      version: 1,
      route: { controlPoints: [{ id: point.id, position: [1, 2] }], segments: [] },
      waypoints: [],
    });
  });

  it('never saves a waypoint at an end of a line, which belongs to its control point', () => {
    const stray = createWaypoint(waypointId('00000000-0000-4000-8000-000000000000'));
    const geometry = firstSegment?.geometry ?? [];
    const route: Route = {
      ...ROUTED_ROUTE,
      segments: [
        { geometry: geometry.map((point, i) => (i === 0 ? { ...point, waypoint: stray } : point)) },
        ...ROUTED_ROUTE.segments.slice(1),
      ],
    };

    expect(serializeRoute(route)).not.toContain(stray.id);
  });

  it('does not save whether the user edited a line', () => {
    const edited: Route = {
      ...ROUTED_ROUTE,
      segments: ROUTED_ROUTE.segments.map((segment) => ({ ...segment, edited: true })),
    };

    expect(serializeRoute(edited)).toBe(serializeRoute(ROUTED_ROUTE));
  });

  it('indents the text', () => {
    expect(serializeRoute(EMPTY_ROUTE)).toContain('\n  "version": 1,');
  });
});
