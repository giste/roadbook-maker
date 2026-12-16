// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { type ControlPoint, controlPointId } from './control-point';
import { type GeoPoint, geoPoint } from './geo-point';
import {
  addControlPoint,
  EMPTY_ROUTE,
  moveControlPoint,
  pendingSegments,
  type Route,
  touchesEditedSegment,
} from './route';
import { setSegmentGeometry } from './segment-geometry';
import { deleteRoutePoint, insertRoutePoint, moveRoutePoint } from './route-point-edits';
import { type RoutePointRef, setWaypoint } from './route-waypoints';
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

/** The calculated point at `offset` of the line that starts at `control`. */
function pointAt(control: ControlPoint, offset: number): RoutePointRef {
  return { control: control.id, offset };
}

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

    const moved = moveRoutePoint(route, pointAt(A, 1), NEW_PLACE);

    const before = route.segments[0]?.line;
    const after = moved.segments[0]?.line;
    // Offset 1 is the first inner point.
    expect(after?.inner[0]).toEqual({ position: NEW_PLACE });
    expect(after?.inner.slice(1)).toEqual(before?.inner.slice(1));
    expect([after?.start, after?.end]).toEqual([before?.start, before?.end]);
  });

  it('keeps the segment routed and leaves the other segments as they were', () => {
    const route = routedRoute();

    const moved = moveRoutePoint(route, pointAt(A, 1), NEW_PLACE);

    expect(pendingSegments(moved)).toEqual([]);
    expect(moved.segments[1]).toBe(route.segments[1]);
    expect(moved.controlPoints).toBe(route.controlPoints);
  });

  it('moves the waypoint with its point and marks it for review', () => {
    const waypoint = createWaypoint(waypointId('w1'));
    const route = setWaypoint(routedRoute(), { control: A.id, offset: 2 }, waypoint);

    const moved = moveRoutePoint(route, pointAt(A, 2), NEW_PLACE);

    expect(moved.segments[0]?.line?.inner[1]).toEqual({
      position: NEW_PLACE,
      waypoint: { ...waypoint, status: 'needsReview' },
    });
  });

  it.each([
    ['the last point of the line', A.id, 3],
    ['a point past the end of the line', A.id, 9],
    ['the last control point, which starts no line', C.id, 1],
    ['an unknown control point', controlPointId('none'), 1],
  ])('returns the same route for %s', (_, control, offset) => {
    const route = routedRoute();

    expect(moveRoutePoint(route, { control, offset }, NEW_PLACE)).toBe(route);
  });

  it('returns the same route for a control point', () => {
    const route = routedRoute();

    expect(moveRoutePoint(route, { control: B.id, offset: 0 }, NEW_PLACE)).toBe(route);
  });

  it('returns the same route for a segment that needs routing', () => {
    const route = addControlPoint(addControlPoint(EMPTY_ROUTE, A), B);

    expect(moveRoutePoint(route, pointAt(A, 1), NEW_PLACE)).toBe(route);
  });
});

describe('deleteRoutePoint', () => {
  it('deletes an inner point and keeps the rest of the line', () => {
    const route = routedRoute();

    const deleted = deleteRoutePoint(route, pointAt(A, 1));

    const before = route.segments[0]?.line;
    expect(deleted.segments[0]?.line).toEqual({ ...before, inner: before?.inner.slice(1) });
  });

  it('keeps the segment routed and leaves the other segments as they were', () => {
    const route = routedRoute();

    const deleted = deleteRoutePoint(route, pointAt(A, 1));

    expect(pendingSegments(deleted)).toEqual([]);
    expect(deleted.segments[1]).toBe(route.segments[1]);
    expect(deleted.controlPoints).toBe(route.controlPoints);
  });

  it('deletes the waypoint with its point', () => {
    const route = setWaypoint(
      routedRoute(),
      { control: A.id, offset: 2 },
      createWaypoint(waypointId('w1')),
    );

    const deleted = deleteRoutePoint(route, pointAt(A, 2));

    expect(deleted.segments[0]?.line?.inner.some((point) => point.waypoint !== undefined)).toBe(
      false,
    );
  });

  it.each([
    ['the last point of the line', A.id, 3],
    ['a point past the end of the line', A.id, 9],
    ['the last control point, which starts no line', C.id, 1],
    ['an unknown control point', controlPointId('none'), 1],
  ])('returns the same route for %s', (_, control, offset) => {
    const route = routedRoute();

    expect(deleteRoutePoint(route, { control, offset })).toBe(route);
  });

  it('returns the same route for a control point', () => {
    const route = routedRoute();

    expect(deleteRoutePoint(route, { control: B.id, offset: 0 })).toBe(route);
  });

  it('returns the same route for a segment that needs routing', () => {
    const route = addControlPoint(addControlPoint(EMPTY_ROUTE, A), B);

    expect(deleteRoutePoint(route, pointAt(A, 1))).toBe(route);
  });
});

describe('insertRoutePoint', () => {
  // Segment 0 runs east along latitude 40.4 from A through (-3.69, 40.4) and (-3.68, 40.4),
  // then on to B. 0.00001 degrees of latitude is about 1.1 m.

  it('inserts a plain point on the line, between two points', () => {
    // About 11 m north of the line, halfway between A and the first inner point.
    const result = insertRoutePoint(routedRoute(), 0, at(-3.695, 40.4001));

    const inner = result?.route.segments[0]?.line?.inner;
    const inserted = inner?.[0];
    expect(inner).toHaveLength(3);
    expect(inserted?.waypoint).toBeUndefined();
    expect(inserted?.position.lon).toBeCloseTo(-3.695, 6);
    expect(inserted?.position.lat).toBeCloseTo(40.4, 6);
    expect(result?.at).toEqual({ control: A.id, offset: 1 });
  });

  it('keeps the segment routed and leaves the other segments as they were', () => {
    const route = routedRoute();

    const result = insertRoutePoint(route, 0, at(-3.695, 40.4001));

    expect(result?.route.segments[1]).toBe(route.segments[1]);
    expect(result?.route.controlPoints).toBe(route.controlPoints);
    expect(result === undefined ? undefined : pendingSegments(result.route)).toEqual([]);
  });

  it('gives the inner point within the snap distance, inserting none', () => {
    const route = routedRoute();

    const result = insertRoutePoint(route, 0, at(-3.69, 40.40005));

    expect(result?.route).toBe(route);
    expect(result?.at).toEqual({ control: A.id, offset: 1 });
  });

  it('gives the control point at an end of the line, inserting none', () => {
    const route = routedRoute();

    expect(insertRoutePoint(route, 0, at(-3.7, 40.4))).toEqual({
      route,
      at: { control: A.id, offset: 0 },
    });
    // On segment 1, near its last point: C.
    expect(insertRoutePoint(route, 1, at(-3.5, 40.60001))?.at).toEqual({
      control: C.id,
      offset: 0,
    });
  });

  it('is undefined for a segment that needs routing or does not exist', () => {
    const pending = addControlPoint(addControlPoint(EMPTY_ROUTE, A), B);

    expect(insertRoutePoint(pending, 0, at(-3.65, 40.45))).toBeUndefined();
    expect(insertRoutePoint(routedRoute(), 5, at(-3.65, 40.45))).toBeUndefined();
  });
});

describe('the edited flag', () => {
  it('is set on the segment whose point was moved, deleted or inserted, and no other', () => {
    const route = routedRoute();

    const edits = [
      moveRoutePoint(route, pointAt(A, 1), NEW_PLACE),
      deleteRoutePoint(route, pointAt(A, 1)),
      insertRoutePoint(route, 0, at(-3.695, 40.4001))?.route,
    ];

    for (const edited of edits) {
      expect(edited?.segments[0]).toMatchObject({ edited: true });
      expect(edited?.segments[1]).toBe(route.segments[1]);
    }
    expect(route.segments[0]).not.toHaveProperty('edited');
  });

  it('is not set when the double-click falls on a point already there', () => {
    const route = routedRoute();

    expect(insertRoutePoint(route, 0, at(-3.69, 40.40005))?.route.segments[0]).not.toHaveProperty(
      'edited',
    );
  });

  it('stays when a waypoint of the segment changes', () => {
    const edited = moveRoutePoint(routedRoute(), pointAt(A, 1), NEW_PLACE);

    const withWaypoint = setWaypoint(
      edited,
      { control: A.id, offset: 2 },
      createWaypoint(waypointId('w1')),
    );

    expect(withWaypoint.segments[0]).toMatchObject({ edited: true });
  });

  it('goes away when the segment is routed again', () => {
    const edited = moveRoutePoint(routedRoute(), pointAt(A, 1), NEW_PLACE);

    const moved = moveControlPoint(edited, B.id, at(-3.61, 40.51));
    const [ends] = pendingSegments(moved);
    if (ends === undefined) throw new Error('No segment needs routing');
    const rerouted = setSegmentGeometry(moved, ends, [ends.from.position, ends.to.position]);

    expect(rerouted.segments[0]).not.toHaveProperty('edited');
  });
});

describe('touchesEditedSegment', () => {
  it('is true for the control points at both ends of an edited segment', () => {
    const route = moveRoutePoint(routedRoute(), pointAt(A, 1), NEW_PLACE);

    expect(touchesEditedSegment(route, A.id)).toBe(true);
    expect(touchesEditedSegment(route, B.id)).toBe(true);
  });

  it('is false for a control point whose segments were not edited', () => {
    const route = moveRoutePoint(routedRoute(), pointAt(A, 1), NEW_PLACE);

    expect(touchesEditedSegment(route, C.id)).toBe(false);
    expect(touchesEditedSegment(routedRoute(), B.id)).toBe(false);
  });

  it('is false for a control point that does not exist', () => {
    const route = moveRoutePoint(routedRoute(), pointAt(A, 1), NEW_PLACE);

    expect(touchesEditedSegment(route, controlPointId('gone'))).toBe(false);
  });
});
