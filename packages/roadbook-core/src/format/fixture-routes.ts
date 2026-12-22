// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * The routes of the format's fixtures, built as domain objects, for the format tests. Each is
 * what its fixture holds, so serializing it gives the fixture, and parsing the fixture gives it.
 *
 * @module
 */

import { type ControlPoint, controlPointId } from '../domain/control-point';
import { type GeoPoint, geoPoint } from '../domain/geo-point';
import { defaultTulip } from '../domain/default-tulip';
import type { Route } from '../domain/route';
import { createWaypoint, waypointId } from '../domain/waypoint';

/** A valid point for the tests. */
export function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const A: ControlPoint = {
  id: controlPointId('9309a85a-f0c6-4bd3-9b84-1c7e98af2238'),
  position: at(-2.13, 40.07),
  waypoint: createWaypoint(waypointId('2f799d2b-c61d-4576-9a96-1c1769840988'), {
    automatic: true,
  }),
};
/** The tulip the user drew at B: a way out that bends, and a small track that starts apart. */
const B_TULIP = {
  track: {
    roadIn: defaultTulip(0).track.roadIn,
    roadOut: { end: { x: 40, y: -50 }, type: 'tarmacRoad', handles: [{ x: 5, y: -30 }] },
  },
  roads: [{ start: { x: -5, y: 3 }, end: { x: -60, y: 0 }, type: 'smallTrack', handles: [] }],
} as const;

const B: ControlPoint = {
  id: controlPointId('4ac319eb-a1f7-4c14-853f-31d4026b34ea'),
  position: at(-2.1227, 40.0745),
  waypoint: {
    ...createWaypoint(waypointId('606190f1-7436-4f1c-9b4f-c086ba0a4de7'), {
      status: 'needsReview',
    }),
    tulip: B_TULIP,
  },
};
const C: ControlPoint = {
  id: controlPointId('23b23ab1-4376-4963-afdb-d333103b7560'),
  position: at(-2.1166, 40.0772),
  waypoint: createWaypoint(waypointId('fa2d2d43-6d3a-4d7e-885c-c8240e0ab68d'), {
    automatic: true,
  }),
};

/** The route of `routed-v1.json`. */
export const ROUTED_ROUTE: Route = {
  controlPoints: [A, B, C],
  segments: [
    {
      line: {
        start: A.position,
        inner: [
          { position: at(-2.1281, 40.0712) },
          {
            position: at(-2.1254, 40.0731),
            waypoint: createWaypoint(waypointId('6c0ef176-ce5a-4a6d-bf27-84848c92215a')),
          },
        ],
        end: B.position,
      },
    },
    {
      line: {
        start: B.position,
        inner: [
          {
            position: at(-2.1198, 40.0761),
            waypoint: createWaypoint(waypointId('6ae9a751-9e63-402e-a203-8f8392766dd4'), {
              status: 'proposed',
            }),
          },
        ],
        end: C.position,
      },
    },
  ],
};
