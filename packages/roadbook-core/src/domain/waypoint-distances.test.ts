// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { type ControlPoint, controlPointId } from './control-point';
import { distanceInMetres } from './geo-distance';
import { type GeoPoint, geoPoint } from './geo-point';
import {
  addControlPoint,
  EMPTY_ROUTE,
  pendingSegments,
  type Route,
  setSegmentGeometry,
} from './route';
import { setWaypoint } from './route-waypoints';
import { createWaypoint, waypointId } from './waypoint';
import { waypointDistances } from './waypoint-distances';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const START = createWaypoint(waypointId('start'));
const MIDDLE = createWaypoint(waypointId('middle'));
const FINISH = createWaypoint(waypointId('finish'));

// A, B and C about 1.1 km apart going north; M1 and M2 on the lines between them.
const A: ControlPoint = { id: controlPointId('a'), position: at(-3.7, 40.4), waypoint: START };
const B: ControlPoint = { id: controlPointId('b'), position: at(-3.7, 40.41) };
const C: ControlPoint = { id: controlPointId('c'), position: at(-3.7, 40.42), waypoint: FINISH };
const M1 = at(-3.701, 40.405);
const M2 = at(-3.699, 40.415);

/** A route through A, B and C, with the lines A-M1-B and B-M2-C when `routed`. */
function route({ routed }: { routed: boolean[] }): Route {
  let result = addControlPoint(addControlPoint(addControlPoint(EMPTY_ROUTE, A), B), C);
  const inner = [M1, M2];
  pendingSegments(result).forEach((ends, i) => {
    const middle = inner[i];
    if (routed[i] !== true || middle === undefined) return;
    result = setSegmentGeometry(result, ends, [ends.from.position, middle, ends.to.position]);
  });
  return result;
}

/** The distance along a line through `points`. */
function along(...points: GeoPoint[]): number {
  return points.slice(1).reduce((sum, point, i) => {
    const before = points[i];
    return before === undefined ? sum : sum + distanceInMetres(before, point);
  }, 0);
}

describe('waypointDistances', () => {
  it('lists no waypoints for an empty route', () => {
    expect(waypointDistances(EMPTY_ROUTE)).toEqual([]);
  });

  it('gives the first waypoint no distance', () => {
    const [start] = waypointDistances(route({ routed: [true, true] }));

    expect(start).toEqual({
      waypoint: START,
      at: { kind: 'controlPoint', id: A.id },
      position: A.position,
      fromPrevious: 0,
      total: 0,
    });
  });

  it('measures along the lines, across control points that are not waypoints', () => {
    const distances = waypointDistances(route({ routed: [true, true] }));
    const length = along(A.position, M1, B.position, M2, C.position);

    expect(distances.map((d) => d.waypoint)).toEqual([START, FINISH]);
    expect(distances[1]?.total).toBeCloseTo(length, 6);
    expect(distances[1]?.fromPrevious).toBeCloseTo(length, 6);
  });

  it('includes the waypoints of calculated points, in route order', () => {
    const routed = setWaypoint(
      route({ routed: [true, true] }),
      { kind: 'calculated', segment: 1, index: 1 },
      MIDDLE,
    );

    const distances = waypointDistances(routed);

    expect(distances.map((d) => d.waypoint)).toEqual([START, MIDDLE, FINISH]);
    expect(distances[1]?.at).toEqual({ kind: 'calculated', segment: 1, index: 1 });
    const toMiddle = along(A.position, M1, B.position, M2);
    expect(distances[1]?.total).toBeCloseTo(toMiddle, 6);
    expect(distances[1]?.fromPrevious).toBeCloseTo(toMiddle, 6);
    expect(distances[2]?.fromPrevious).toBeCloseTo(along(M2, C.position), 6);
  });

  it('still knows the distance between two waypoints after a segment that needs routing', () => {
    // A pending A-B, then B-M2-C routed with waypoints on B and M2.
    let pending = route({ routed: [false, true] });
    pending = setWaypoint(pending, { kind: 'controlPoint', id: B.id }, MIDDLE);
    const OTHER = createWaypoint(waypointId('other'));
    pending = setWaypoint(pending, { kind: 'calculated', segment: 1, index: 1 }, OTHER);

    const distances = waypointDistances(pending);

    expect(distances.map((d) => d.waypoint)).toEqual([START, MIDDLE, OTHER, FINISH]);
    // B's stretch crosses the pending segment; the totals after it are unknown.
    expect(distances[1]).toMatchObject({ fromPrevious: undefined, total: undefined });
    expect(distances[2]?.fromPrevious).toBeCloseTo(along(B.position, M2), 6);
    expect(distances[2]?.total).toBeUndefined();
    expect(distances[3]?.fromPrevious).toBeCloseTo(along(M2, C.position), 6);
  });

  it('does not know the distances after a segment that needs routing', () => {
    const distances = waypointDistances(route({ routed: [true, false] }));

    expect(distances[0]?.total).toBe(0);
    expect(distances[1]).toMatchObject({
      waypoint: FINISH,
      fromPrevious: undefined,
      total: undefined,
    });
  });
});
