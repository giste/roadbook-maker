// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { type ControlPoint, controlPointId } from './control-point';
import { type GeoPoint, geoPoint } from './geo-point';
import {
  addControlPoint,
  EMPTY_ROUTE,
  removeControlPoint,
  pendingSegments,
  type Route,
} from './route';
import { setSegmentGeometry } from './segment-geometry';
import {
  confirmWaypoint,
  droppedWaypoints,
  ensureEndWaypoints,
  isEndControlPoint,
  removeWaypoint,
  routePointAt,
  routeWaypoints,
  setWaypoint,
  setWaypointTulip,
  waypointAt,
} from './route-waypoints';
import { defaultTulip } from './default-tulip';
import { createWaypoint, markForReview, waypointId } from './waypoint';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const A: ControlPoint = { id: controlPointId('a'), position: at(-3.7, 40.4) };
const B: ControlPoint = { id: controlPointId('b'), position: at(-3.6, 40.5) };
const C: ControlPoint = { id: controlPointId('c'), position: at(-3.5, 40.6) };

const W1 = createWaypoint(waypointId('w1'));
const W2 = createWaypoint(waypointId('w2'));
const W3 = createWaypoint(waypointId('w3'));
const W4 = createWaypoint(waypointId('w4'));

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

describe('isEndControlPoint', () => {
  it('is true for the first and the last control points', () => {
    const route = routedRoute();

    expect(isEndControlPoint(route, A.id)).toBe(true);
    expect(isEndControlPoint(route, C.id)).toBe(true);
  });

  it('is false for a control point in between', () => {
    expect(isEndControlPoint(routedRoute(), B.id)).toBe(false);
  });

  it('is false for an unknown control point and for an empty route', () => {
    expect(isEndControlPoint(routedRoute(), controlPointId('x'))).toBe(false);
    expect(isEndControlPoint(EMPTY_ROUTE, A.id)).toBe(false);
  });
});

describe('routePointAt', () => {
  it('finds a control point', () => {
    const route = routedRoute();

    expect(routePointAt(route, { control: B.id, offset: 0 })).toBe(route.controlPoints[1]);
  });

  it('finds a calculated point', () => {
    const route = routedRoute();

    expect(routePointAt(route, { control: B.id, offset: 2 })).toBe(
      route.segments[1]?.line?.inner[1],
    );
  });

  it('finds nothing where there is no such point', () => {
    const route = routedRoute();
    const pending = addControlPoint(addControlPoint(EMPTY_ROUTE, A), B);

    expect(routePointAt(route, { control: controlPointId('x'), offset: 0 })).toBeUndefined();
    expect(routePointAt(route, { control: controlPointId('none'), offset: 1 })).toBeUndefined();
    expect(routePointAt(route, { control: B.id, offset: 9 })).toBeUndefined();
    expect(routePointAt(pending, { control: A.id, offset: 1 })).toBeUndefined();
  });
});

describe('waypointAt', () => {
  it('finds the waypoint of a control point', () => {
    const route = setWaypoint(routedRoute(), { control: B.id, offset: 0 }, W1);

    expect(waypointAt(route, { control: B.id, offset: 0 })).toBe(W1);
  });

  it('finds the waypoint of a calculated point', () => {
    const ref = { control: B.id, offset: 2 } as const;
    const route = setWaypoint(routedRoute(), ref, W1);

    expect(waypointAt(route, ref)).toBe(W1);
  });

  it('finds nothing on a plain point', () => {
    const route = routedRoute();

    expect(waypointAt(route, { control: B.id, offset: 0 })).toBeUndefined();
    expect(waypointAt(route, { control: B.id, offset: 2 })).toBeUndefined();
  });

  it('finds nothing where there is no such point', () => {
    const route = routedRoute();
    const pending = addControlPoint(addControlPoint(EMPTY_ROUTE, A), B);

    expect(waypointAt(route, { control: controlPointId('x'), offset: 0 })).toBeUndefined();
    expect(waypointAt(route, { control: controlPointId('none'), offset: 1 })).toBeUndefined();
    expect(waypointAt(route, { control: B.id, offset: 9 })).toBeUndefined();
    expect(waypointAt(pending, { control: A.id, offset: 1 })).toBeUndefined();
  });
});

describe('setWaypoint', () => {
  it('marks a control point as a waypoint', () => {
    const route = setWaypoint(routedRoute(), { control: B.id, offset: 0 }, W1);

    expect(route.controlPoints[1]).toEqual({ ...B, waypoint: W1 });
  });

  it('marks an inner calculated point as a waypoint', () => {
    const before = routedRoute();

    const route = setWaypoint(before, { control: B.id, offset: 2 }, W1);

    expect(route.segments[1]?.line?.inner[1]).toEqual({
      position: before.segments[1]?.line?.inner[1]?.position,
      waypoint: W1,
    });
  });

  it('keeps the other segments and points as they were', () => {
    const before = routedRoute();

    const route = setWaypoint(before, { control: B.id, offset: 2 }, W1);

    expect(route.segments[0]).toBe(before.segments[0]);
    expect(route.controlPoints).toBe(before.controlPoints);
    expect(route.segments[1]?.line?.inner[0]).toBe(before.segments[1]?.line?.inner[0]);
  });

  it.each([
    { case: 'the last point of a line', control: A.id, offset: 3 },
    { case: 'a point past the end of a line', control: A.id, offset: 9 },
    { case: 'the last control point, which starts no line', control: C.id, offset: 1 },
    { case: 'an unknown control point', control: controlPointId('none'), offset: 1 },
  ])('ignores $case', ({ control, offset }) => {
    const route = routedRoute();

    expect(setWaypoint(route, { control, offset }, W1)).toBe(route);
  });

  it('ignores a segment that needs routing', () => {
    const route = addControlPoint(EMPTY_ROUTE, A);
    const pending = addControlPoint(route, B);

    expect(setWaypoint(pending, { control: A.id, offset: 1 }, W1)).toBe(pending);
  });

  it('ignores an unknown control point', () => {
    const route = routedRoute();

    expect(setWaypoint(route, { control: controlPointId('x'), offset: 0 }, W1)).toBe(route);
  });

  it('does not replace a waypoint that is already there', () => {
    const route = setWaypoint(routedRoute(), { control: A.id, offset: 0 }, W1);
    const ref = { control: A.id, offset: 1 } as const;
    const withInner = setWaypoint(route, ref, W1);

    expect(setWaypoint(route, { control: A.id, offset: 0 }, W2)).toBe(route);
    expect(setWaypoint(withInner, ref, W2)).toBe(withInner);
  });
});

describe('removeWaypoint', () => {
  it('turns a control point back into a plain point', () => {
    const route = setWaypoint(routedRoute(), { control: B.id, offset: 0 }, W1);

    expect(removeWaypoint(route, W1.id).controlPoints[1]).toEqual(B);
  });

  it('turns a calculated point back into a plain point', () => {
    const before = routedRoute();
    const route = setWaypoint(before, { control: B.id, offset: 2 }, W1);

    expect(removeWaypoint(route, W1.id).segments[1]).toEqual(before.segments[1]);
  });

  it('removes only the waypoint with that id', () => {
    let route = setWaypoint(routedRoute(), { control: A.id, offset: 1 }, W1);
    route = setWaypoint(route, { control: B.id, offset: 1 }, W2);

    const after = removeWaypoint(route, W1.id);

    expect(after.segments[1]).toBe(route.segments[1]);
    expect(after.segments[0]?.line?.inner[0]?.waypoint).toBeUndefined();
  });

  it('returns the same route for an unknown id', () => {
    const route = routedRoute();

    expect(removeWaypoint(route, waypointId('x'))).toBe(route);
  });
});

describe('routeWaypoints', () => {
  it('has none for a route with no waypoints', () => {
    expect(routeWaypoints(routedRoute())).toEqual([]);
  });

  it('lists the waypoints in route order, with their positions', () => {
    const before = routedRoute();
    // Set in a different order from the route's, to show the result follows the route.
    let route = setWaypoint(before, { control: C.id, offset: 0 }, W1);
    route = setWaypoint(route, { control: B.id, offset: 1 }, W2);
    route = setWaypoint(route, { control: B.id, offset: 0 }, W3);
    route = setWaypoint(route, { control: A.id, offset: 2 }, W4);

    expect(routeWaypoints(route)).toEqual([
      { waypoint: W4, position: before.segments[0]?.line?.inner[1]?.position },
      { waypoint: W3, position: B.position },
      { waypoint: W2, position: before.segments[1]?.line?.inner[0]?.position },
      { waypoint: W1, position: C.position },
    ]);
  });

  it('lists the waypoints of the control points while their segments need routing', () => {
    let route = addControlPoint(addControlPoint(EMPTY_ROUTE, A), B);
    route = setWaypoint(route, { control: B.id, offset: 0 }, W1);
    route = setWaypoint(route, { control: A.id, offset: 0 }, W2);

    expect(routeWaypoints(route)).toEqual([
      { waypoint: W2, position: A.position },
      { waypoint: W1, position: B.position },
    ]);
  });
});

describe('ensureEndWaypoints', () => {
  /** Makes ids e1, e2, … in order, and counts them. */
  function idMaker() {
    let count = 0;
    const newId = () => {
      count += 1;
      return waypointId(`e${String(count)}`);
    };
    return { newId, made: () => count };
  }

  /** The waypoint of each control point, as `[id, automatic]`, or null. */
  function endMarks(route: Route) {
    return route.controlPoints.map(({ waypoint }) =>
      waypoint === undefined ? null : [waypoint.id, waypoint.automatic],
    );
  }

  it('leaves an empty route as it is', () => {
    expect(ensureEndWaypoints(EMPTY_ROUTE, idMaker().newId)).toBe(EMPTY_ROUTE);
  });

  it('makes a lone point a waypoint: it is the start and the finish', () => {
    const route = ensureEndWaypoints(addControlPoint(EMPTY_ROUTE, A), idMaker().newId);

    expect(endMarks(route)).toEqual([['e1', true]]);
  });

  it('makes the first and last points automatic waypoints', () => {
    const route = ensureEndWaypoints(routedRoute(), idMaker().newId);

    expect(endMarks(route)).toEqual([['e1', true], null, ['e2', true]]);
  });

  it('moves the automatic waypoint to a new last point', () => {
    const { newId } = idMaker();
    const twoPoints = addControlPoint(addControlPoint(EMPTY_ROUTE, A), B);
    const before = ensureEndWaypoints(twoPoints, newId);

    const after = ensureEndWaypoints(addControlPoint(before, C), newId);

    // B is no longer an end, so it loses its automatic waypoint; C gets a new one.
    expect(endMarks(after)).toEqual([['e1', true], null, ['e3', true]]);
  });

  it('gives the new first point a waypoint when the first one is removed', () => {
    const { newId } = idMaker();
    const before = ensureEndWaypoints(routedRoute(), newId);

    const after = ensureEndWaypoints(removeControlPoint(before, A.id), newId);

    expect(endMarks(after)).toEqual([
      ['e3', true],
      ['e2', true],
    ]);
  });

  it('keeps a waypoint the user made, at an end or in between', () => {
    let route = setWaypoint(routedRoute(), { control: A.id, offset: 0 }, W1);
    route = setWaypoint(route, { control: B.id, offset: 0 }, W2);

    const after = ensureEndWaypoints(route, idMaker().newId);

    expect(endMarks(after)).toEqual([
      ['w1', false],
      ['w2', false],
      ['e1', true],
    ]);
  });

  it('returns the same route, making no ids, when the ends are already waypoints', () => {
    const { newId, made } = idMaker();
    const route = ensureEndWaypoints(routedRoute(), newId);

    expect(ensureEndWaypoints(route, newId)).toBe(route);
    expect(made()).toBe(2);
  });

  it('keeps the other control points as they were', () => {
    const before = routedRoute();

    const after = ensureEndWaypoints(before, idMaker().newId);

    expect(after.controlPoints[1]).toBe(before.controlPoints[1]);
    expect(after.segments).toBe(before.segments);
  });
});

describe('droppedWaypoints', () => {
  it('finds none when the same waypoints are still there, even on other points', () => {
    const before = setWaypoint(routedRoute(), { control: A.id, offset: 1 }, W1);
    // W1 moves to the next point: it is still in the route.
    const after = setWaypoint(removeWaypoint(before, W1.id), { control: A.id, offset: 2 }, W1);

    expect(droppedWaypoints(before, after)).toEqual([]);
  });

  it('finds the waypoints that are gone, in route order', () => {
    let before = setWaypoint(routedRoute(), { control: B.id, offset: 1 }, W1);
    before = setWaypoint(before, { control: B.id, offset: 0 }, W2);
    before = setWaypoint(before, { control: A.id, offset: 1 }, W3);

    const after = removeWaypoint(removeWaypoint(before, W1.id), W3.id);

    expect(droppedWaypoints(before, after)).toEqual([W3, W1]);
  });

  it('leaves out proposed waypoints that are gone', () => {
    const proposal = createWaypoint(waypointId('p1'), { status: 'proposed' });
    const before = setWaypoint(routedRoute(), { control: A.id, offset: 1 }, proposal);

    const after = removeWaypoint(before, proposal.id);

    expect(droppedWaypoints(before, after)).toEqual([]);
  });
});

describe('confirmWaypoint', () => {
  const MOVED = markForReview(W1);

  it('confirms the waypoint of a control point that needed review', () => {
    const route = setWaypoint(routedRoute(), { control: B.id, offset: 0 }, MOVED);

    const after = confirmWaypoint(route, W1.id);

    expect(after.controlPoints[1]?.waypoint).toEqual({ ...MOVED, status: 'confirmed' });
  });

  it('confirms a proposed waypoint, keeping its id', () => {
    const proposal = createWaypoint(waypointId('p1'), { status: 'proposed' });
    const ref = { control: A.id, offset: 1 } as const;
    const route = setWaypoint(routedRoute(), ref, proposal);

    const after = confirmWaypoint(route, proposal.id);

    expect(after.segments[0]?.line?.inner[0]?.waypoint).toEqual({
      ...proposal,
      status: 'confirmed',
    });
  });

  it('confirms the waypoint of a calculated point, changing only its segment', () => {
    const ref = { control: B.id, offset: 2 } as const;
    const route = setWaypoint(routedRoute(), ref, MOVED);

    const after = confirmWaypoint(route, W1.id);

    expect(after.segments[1]?.line?.inner[1]?.waypoint?.status).toBe('confirmed');
    expect(after.segments[0]).toBe(route.segments[0]);
  });

  it('returns the same route for an unknown id', () => {
    const route = routedRoute();

    expect(confirmWaypoint(route, waypointId('x'))).toBe(route);
  });
});

describe('setWaypointTulip', () => {
  const DRAWN = defaultTulip(45);

  it('gives the waypoint of a control point its tulip', () => {
    const route = setWaypoint(routedRoute(), { control: B.id, offset: 0 }, W1);

    const after = setWaypointTulip(route, W1.id, DRAWN);

    expect(after.controlPoints[1]?.waypoint).toEqual({ ...W1, tulip: DRAWN });
  });

  it('confirms a proposed waypoint of a calculated point', () => {
    const proposal = createWaypoint(waypointId('p1'), { status: 'proposed' });
    const route = setWaypoint(routedRoute(), { control: A.id, offset: 1 }, proposal);

    const after = setWaypointTulip(route, proposal.id, DRAWN);

    expect(after.segments[0]?.line?.inner[0]?.waypoint).toEqual({
      ...proposal,
      tulip: DRAWN,
      status: 'confirmed',
    });
  });

  it('confirms a waypoint that needed review', () => {
    const route = setWaypoint(routedRoute(), { control: B.id, offset: 0 }, markForReview(W1));

    const after = setWaypointTulip(route, W1.id, DRAWN);

    expect(after.controlPoints[1]?.waypoint?.status).toBe('confirmed');
  });

  it('gives back the same route when no point has the waypoint', () => {
    const route = routedRoute();

    expect(setWaypointTulip(route, waypointId('missing'), DRAWN)).toBe(route);
  });
});
