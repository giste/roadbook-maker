// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { routedRoadbookV1 } from '@roadbook-maker/format';
import { describe, expect, it } from 'vitest';

import { controlPointId } from '../domain/control-point';
import { EMPTY_ROUTE, type Route } from '../domain/route';
import { createWaypoint, waypointId } from '../domain/waypoint';
import { at, ROUTED_ROUTE } from './fixture-routes';
import type { RoadbookFileV1 } from './roadbook-file-v1';
import { serializeRoute } from './serialize-roadbook';
import { isRoadbookFileV1 } from './validate-roadbook-file';

/** The parsed JSON of the route's file. */
function saved(route: Route): unknown {
  return JSON.parse(serializeRoute(route));
}

/** The route's file, checked against the schema, so the test can read its fields. */
function savedFile(route: Route): RoadbookFileV1 {
  const file = saved(route);
  if (!isRoadbookFileV1(file)) throw new Error('The schema rejects the saved file');
  return file;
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
        { line: null, keptWaypoints: [{ waypoint: kept, position: at(-2.1254, 40.0731) }] },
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

  it('saves the tulip the user drew with their waypoint, and only theirs', () => {
    const file = savedFile(ROUTED_ROUTE);
    const [a, b] = file.route.controlPoints;

    // B's waypoint has a drawn tulip; A's has the default one, which is not saved there.
    expect(b?.waypoint?.tulip).toEqual({
      track: {
        roadIn: { end: [0, 35], type: 'track', handles: [] },
        roadOut: { end: [40, -50], type: 'tarmacRoad', handles: [[5, -30]] },
      },
      roads: [{ start: [-5, 3], end: [-60, 0], type: 'smallTrack', handles: [] }],
    });
    expect(a?.waypoint).not.toHaveProperty('tulip');
  });

  it('saves the tulip to draw for each waypoint: the drawn one, or the default one', () => {
    const file = savedFile(ROUTED_ROUTE);

    // Waypoint 3 is B, with its drawn tulip; the start goes straight on.
    expect(file.waypoints[2]?.tulip).toEqual(file.route.controlPoints[1]?.waypoint?.tulip);
    expect(file.waypoints[0]?.tulip).toEqual({
      track: {
        roadIn: { end: [0, 35], type: 'track', handles: [] },
        roadOut: { end: [0, -60], type: 'track', handles: [] },
      },
      roads: [],
    });
  });

  it('saves no tulip to draw while the turn is unknown', () => {
    const route: Route = {
      ...ROUTED_ROUTE,
      segments: [{ line: null, keptWaypoints: [] }, ...ROUTED_ROUTE.segments.slice(1)],
    };

    // Waypoint 2 is next to the segment that needs routing, so its turn is unknown.
    expect(savedFile(route).waypoints[1]?.tulip).toBeNull();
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
