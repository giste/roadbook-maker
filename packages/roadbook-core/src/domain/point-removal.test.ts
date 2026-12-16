// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { type ControlPoint, controlPointId } from './control-point';
import { type GeoPoint, geoPoint } from './geo-point';
import { pointRemovalLosses } from './point-removal';
import { addControlPoint, EMPTY_ROUTE, pendingSegments, type Route } from './route';
import { moveRoutePoint } from './route-point-edits';
import { type RoutePointRef, setWaypoint } from './route-waypoints';
import { setSegmentGeometry } from './segment-geometry';
import { createWaypoint, type Waypoint, waypointId } from './waypoint';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const A: ControlPoint = { id: controlPointId('a'), position: at(-3.7, 40.4) };
const B: ControlPoint = { id: controlPointId('b'), position: at(-3.6, 40.5) };
const C: ControlPoint = { id: controlPointId('c'), position: at(-3.5, 40.6) };
/** The calculated point in the middle of the line from A to B. */
const MIDDLE: RoutePointRef = { control: A.id, offset: 1 };
const ON_B: RoutePointRef = { control: B.id, offset: 0 };

/** A route through A, B and C, each line with one inner point. */
function routedRoute(): Route {
  let route = [A, B, C].reduce(addControlPoint, EMPTY_ROUTE);
  for (const { from, to } of pendingSegments(route)) {
    const middle = at((from.position.lon + to.position.lon) / 2, from.position.lat);
    route = setSegmentGeometry(route, { from, to }, [from.position, middle, to.position]);
  }
  return route;
}

/** `routedRoute()` with `waypoint` on the point `ref`. */
function withWaypoint(ref: RoutePointRef, waypoint: Waypoint): Route {
  return setWaypoint(routedRoute(), ref, waypoint);
}

const NONE = { waypoint: false, edits: false };

describe('pointRemovalLosses', () => {
  it('loses nothing for a plain point, or one that does not exist', () => {
    expect(pointRemovalLosses(routedRoute(), MIDDLE)).toEqual(NONE);
    expect(pointRemovalLosses(routedRoute(), ON_B)).toEqual(NONE);
    expect(pointRemovalLosses(routedRoute(), { control: controlPointId('x'), offset: 0 })).toEqual(
      NONE,
    );
  });

  it('loses a waypoint the user made or accepted, on any point', () => {
    const waypoint = createWaypoint(waypointId('w'));

    expect(pointRemovalLosses(withWaypoint(MIDDLE, waypoint), MIDDLE).waypoint).toBe(true);
    expect(pointRemovalLosses(withWaypoint(ON_B, waypoint), ON_B).waypoint).toBe(true);
  });

  it('loses no waypoint the route made at an end, nor a proposed one', () => {
    const automatic = createWaypoint(waypointId('w'), { automatic: true });
    const proposed = createWaypoint(waypointId('w'), { status: 'proposed' });
    const onA: RoutePointRef = { control: A.id, offset: 0 };

    expect(pointRemovalLosses(withWaypoint(onA, automatic), onA).waypoint).toBe(false);
    expect(pointRemovalLosses(withWaypoint(MIDDLE, proposed), MIDDLE).waypoint).toBe(false);
  });

  it('loses the hand edits of a line next to a control point, and only then', () => {
    const edited = moveRoutePoint(routedRoute(), MIDDLE, at(-3.65, 40.41));

    expect(pointRemovalLosses(edited, ON_B).edits).toBe(true);
    expect(pointRemovalLosses(edited, { control: C.id, offset: 0 }).edits).toBe(false);
    // Removing a calculated point is itself an edit by hand.
    expect(pointRemovalLosses(edited, MIDDLE).edits).toBe(false);
  });
});
