// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { type ControlPoint, controlPointId } from './control-point';
import { type GeoPoint, geoPoint } from './geo-point';
import {
  addControlPoint,
  EMPTY_ROUTE,
  pendingSegments,
  type Route,
  setSegmentGeometry,
} from './route';
import { deleteRoutePoint, moveRoutePoint } from './route-point-edits';
import { setWaypoint } from './route-waypoints';
import { createWaypoint, waypointId } from './waypoint';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const A: ControlPoint = { id: controlPointId('a'), position: at(-3.7, 40.4) };
const B: ControlPoint = { id: controlPointId('b'), position: at(-3.6, 40.5) };
const C: ControlPoint = { id: controlPointId('c'), position: at(-3.5, 40.6) };

const NEW_PLACE = at(-3.65, 40.48);

/** A route through A, B and C, each segment with a line of four points: two inner ones. */
function routedRoute(): Route {
  let route = addControlPoint(addControlPoint(addControlPoint(EMPTY_ROUTE, A), B), C);
  for (const { from, to } of pendingSegments(route)) {
    const { lon, lat } = from.position;
    const inner = [at(lon + 0.01, lat), at(lon + 0.02, lat)];
    route = setSegmentGeometry(route, { from, to }, [from.position, ...inner, to.position]);
  }
  return route;
}

describe('moveRoutePoint', () => {
  it('moves an inner point and keeps the rest of the line', () => {
    const route = routedRoute();

    const moved = moveRoutePoint(route, 0, 1, NEW_PLACE);

    const before = route.segments[0]?.geometry;
    const after = moved.segments[0]?.geometry;
    expect(after?.[1]).toEqual({ position: NEW_PLACE });
    expect(after?.filter((_, i) => i !== 1)).toEqual(before?.filter((_, i) => i !== 1));
  });

  it('keeps the segment routed and leaves the other segments as they were', () => {
    const route = routedRoute();

    const moved = moveRoutePoint(route, 0, 1, NEW_PLACE);

    expect(pendingSegments(moved)).toEqual([]);
    expect(moved.segments[1]).toBe(route.segments[1]);
    expect(moved.controlPoints).toBe(route.controlPoints);
  });

  it('moves the waypoint with its point and marks it for review', () => {
    const waypoint = createWaypoint(waypointId('w1'));
    const route = setWaypoint(
      routedRoute(),
      { kind: 'calculated', segment: 0, index: 2 },
      waypoint,
    );

    const moved = moveRoutePoint(route, 0, 2, NEW_PLACE);

    expect(moved.segments[0]?.geometry?.[2]).toEqual({
      position: NEW_PLACE,
      waypoint: { ...waypoint, status: 'needsReview' },
    });
  });

  it.each([
    ['the first point of the line', 0, 0],
    ['the last point of the line', 0, 3],
    ['a point past the end of the line', 0, 9],
    ['a segment that does not exist', 5, 1],
  ])('returns the same route for %s', (_, segment, index) => {
    const route = routedRoute();

    expect(moveRoutePoint(route, segment, index, NEW_PLACE)).toBe(route);
  });

  it('returns the same route for a segment that needs routing', () => {
    const route = addControlPoint(addControlPoint(EMPTY_ROUTE, A), B);

    expect(moveRoutePoint(route, 0, 1, NEW_PLACE)).toBe(route);
  });
});

describe('deleteRoutePoint', () => {
  it('deletes an inner point and keeps the rest of the line', () => {
    const route = routedRoute();

    const deleted = deleteRoutePoint(route, 0, 1);

    const before = route.segments[0]?.geometry;
    expect(deleted.segments[0]?.geometry).toEqual(before?.filter((_, i) => i !== 1));
  });

  it('keeps the segment routed and leaves the other segments as they were', () => {
    const route = routedRoute();

    const deleted = deleteRoutePoint(route, 0, 1);

    expect(pendingSegments(deleted)).toEqual([]);
    expect(deleted.segments[1]).toBe(route.segments[1]);
    expect(deleted.controlPoints).toBe(route.controlPoints);
  });

  it('deletes the waypoint with its point', () => {
    const route = setWaypoint(
      routedRoute(),
      { kind: 'calculated', segment: 0, index: 2 },
      createWaypoint(waypointId('w1')),
    );

    const deleted = deleteRoutePoint(route, 0, 2);

    expect(deleted.segments[0]?.geometry?.some((point) => point.waypoint !== undefined)).toBe(
      false,
    );
  });

  it.each([
    ['the first point of the line', 0, 0],
    ['the last point of the line', 0, 3],
    ['a point past the end of the line', 0, 9],
    ['a segment that does not exist', 5, 1],
  ])('returns the same route for %s', (_, segment, index) => {
    const route = routedRoute();

    expect(deleteRoutePoint(route, segment, index)).toBe(route);
  });

  it('returns the same route for a segment that needs routing', () => {
    const route = addControlPoint(addControlPoint(EMPTY_ROUTE, A), B);

    expect(deleteRoutePoint(route, 0, 1)).toBe(route);
  });
});
