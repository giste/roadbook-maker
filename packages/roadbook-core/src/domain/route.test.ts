// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { type ControlPoint, controlPointId } from './control-point';
import { type GeoPoint, geoPoint } from './geo-point';
import { routeWaypoints, setWaypoint } from './route-waypoints';
import { createWaypoint, type Waypoint, waypointId } from './waypoint';
import {
  addControlPoint,
  EMPTY_ROUTE,
  innerPoints,
  isInnerIndex,
  linePositions,
  moveControlPoint,
  pendingSegments,
  removeControlPoint,
  replaceSegment,
  type Route,
} from './route';
import { setSegmentGeometry } from './segment-geometry';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const A: ControlPoint = { id: controlPointId('a'), position: at(-3.7, 40.4) };
const B: ControlPoint = { id: controlPointId('b'), position: at(-3.6, 40.5) };
const C: ControlPoint = { id: controlPointId('c'), position: at(-3.5, 40.6) };
const D: ControlPoint = { id: controlPointId('d'), position: at(-3.4, 40.7) };

/** A line for the segment from `from` to `to`: its two ends and a point in between. */
function lineBetween(from: ControlPoint, to: ControlPoint): readonly GeoPoint[] {
  const middle = at(
    (from.position.lon + to.position.lon) / 2,
    (from.position.lat + to.position.lat) / 2,
  );
  return [from.position, middle, to.position];
}

/** A route through `points` with every segment routed. */
function routedRoute(...points: ControlPoint[]): Route {
  let route = EMPTY_ROUTE;
  for (const point of points) route = addControlPoint(route, point);
  for (const ends of pendingSegments(route)) {
    route = setSegmentGeometry(route, ends, lineBetween(ends.from, ends.to));
  }
  return route;
}

describe('EMPTY_ROUTE', () => {
  it('has no points and no segments', () => {
    expect(EMPTY_ROUTE).toEqual({ controlPoints: [], segments: [] });
  });
});

describe('linePositions and innerPoints', () => {
  it('give the whole line and the points between its ends of a routed segment', () => {
    const [segment] = routedRoute(A, B).segments;
    if (segment === undefined) throw new Error('The route has no segment');
    const [, middle] = lineBetween(A, B);

    expect(linePositions(segment)).toEqual(lineBetween(A, B));
    expect(innerPoints(segment)).toEqual([{ position: middle }]);
  });

  it('give nothing for a segment that needs routing', () => {
    const [segment] = addControlPoint(addControlPoint(EMPTY_ROUTE, A), B).segments;
    if (segment === undefined) throw new Error('The route has no segment');

    expect(linePositions(segment)).toEqual([]);
    expect(innerPoints(segment)).toEqual([]);
  });
});

describe('isInnerIndex', () => {
  const line = ['start', 'inner', 'inner', 'end'];

  it('is true for the points between the ends', () => {
    expect(isInnerIndex(line, 1)).toBe(true);
    expect(isInnerIndex(line, 2)).toBe(true);
  });

  it('is false for the ends and for indexes outside the line', () => {
    expect(isInnerIndex(line, 0)).toBe(false);
    expect(isInnerIndex(line, 3)).toBe(false);
    expect(isInnerIndex(line, -1)).toBe(false);
    expect(isInnerIndex(line, 4)).toBe(false);
  });
});

describe('replaceSegment', () => {
  it('replaces only the segment at the index', () => {
    const before = routedRoute(A, B, C);
    const segment = { geometry: lineBetween(A, B).map((position) => ({ position })) };

    const after = replaceSegment(before, 1, segment);

    expect(after.controlPoints).toBe(before.controlPoints);
    expect(after.segments[0]).toBe(before.segments[0]);
    expect(after.segments[1]).toBe(segment);
  });

  it('keeps the segments when there is no segment at the index', () => {
    const before = routedRoute(A, B);

    expect(replaceSegment(before, 5, { geometry: [] }).segments).toEqual(before.segments);
  });
});

describe('addControlPoint', () => {
  it('adds the first point with no segment', () => {
    expect(addControlPoint(EMPTY_ROUTE, A)).toEqual({ controlPoints: [A], segments: [] });
  });

  it('adds a point at the end, with a segment from the last point that needs routing', () => {
    const route = addControlPoint(routedRoute(A, B), C);

    expect(route.controlPoints).toEqual([A, B, C]);
    expect(pendingSegments(route)).toEqual([{ from: B, to: C }]);
  });

  it('keeps the other segments as they were', () => {
    const before = routedRoute(A, B);

    const after = addControlPoint(before, C);

    expect(after.segments[0]).toBe(before.segments[0]);
  });
});

describe('moveControlPoint', () => {
  const moved = (point: ControlPoint) => ({ ...point, position: at(0, 0) });

  it('moves the point and re-routes the segments before and after it', () => {
    const before = routedRoute(A, B, C, D);

    const after = moveControlPoint(before, B.id, at(0, 0));

    expect(after.controlPoints).toEqual([A, moved(B), C, D]);
    expect(pendingSegments(after)).toEqual([
      { from: A, to: moved(B) },
      { from: moved(B), to: C },
    ]);
    // The segment from C to D keeps its line.
    expect(after.segments[2]).toBe(before.segments[2]);
  });

  it('re-routes only the segment after the first point', () => {
    const before = routedRoute(A, B, C);

    const after = moveControlPoint(before, A.id, at(0, 0));

    expect(pendingSegments(after)).toEqual([{ from: moved(A), to: B }]);
    expect(after.segments[1]).toBe(before.segments[1]);
  });

  it('re-routes only the segment before the last point', () => {
    const before = routedRoute(A, B, C);

    const after = moveControlPoint(before, C.id, at(0, 0));

    expect(pendingSegments(after)).toEqual([{ from: B, to: moved(C) }]);
    expect(after.segments[0]).toBe(before.segments[0]);
  });

  it('moves a lone point, which has no segment', () => {
    const after = moveControlPoint(routedRoute(A), A.id, at(0, 0));

    expect(after).toEqual({ controlPoints: [moved(A)], segments: [] });
  });

  it('returns the same route when no point has the id', () => {
    const route = routedRoute(A, B);

    expect(moveControlPoint(route, controlPointId('unknown'), at(0, 0))).toBe(route);
  });

  it('moves the waypoint of the point with it, marked for review', () => {
    const waypoint = createWaypoint(waypointId('w1'));
    const route = routedRoute(A, { ...B, waypoint }, C);

    const after = moveControlPoint(route, B.id, at(0, 0));

    expect(after.controlPoints[1]).toEqual({
      ...B,
      position: at(0, 0),
      waypoint: { id: waypoint.id, status: 'needsReview', automatic: false },
    });
  });

  it('adds no waypoint to a point that is not one', () => {
    const after = moveControlPoint(routedRoute(A, B), B.id, at(0, 0));

    expect(after.controlPoints[1]).not.toHaveProperty('waypoint');
  });
});

describe('removeControlPoint', () => {
  it('joins the two segments of a point in between into one that needs routing', () => {
    const before = routedRoute(A, B, C, D);

    const after = removeControlPoint(before, B.id);

    expect(after.controlPoints).toEqual([A, C, D]);
    expect(after.segments).toHaveLength(2);
    expect(pendingSegments(after)).toEqual([{ from: A, to: C }]);
    expect(after.segments[1]).toBe(before.segments[2]);
  });

  it('removes the first point with its segment, routing nothing', () => {
    const before = routedRoute(A, B, C);

    const after = removeControlPoint(before, A.id);

    expect(after.controlPoints).toEqual([B, C]);
    expect(after.segments).toEqual([before.segments[1]]);
    expect(pendingSegments(after)).toEqual([]);
  });

  it('removes the last point with its segment, routing nothing', () => {
    const before = routedRoute(A, B, C);

    const after = removeControlPoint(before, C.id);

    expect(after.controlPoints).toEqual([A, B]);
    expect(after.segments).toEqual([before.segments[0]]);
  });

  it('removes a lone point', () => {
    expect(removeControlPoint(routedRoute(A), A.id)).toEqual(EMPTY_ROUTE);
  });

  it('returns the same route when no point has the id', () => {
    const route = routedRoute(A, B);

    expect(removeControlPoint(route, controlPointId('unknown'))).toBe(route);
  });
});

describe('pendingSegments', () => {
  it('lists nothing for a route with every segment routed', () => {
    expect(pendingSegments(routedRoute(A, B, C))).toEqual([]);
  });

  it('lists the ends of every segment that needs routing, in route order', () => {
    let route = EMPTY_ROUTE;
    for (const point of [A, B, C]) route = addControlPoint(route, point);

    expect(pendingSegments(route)).toEqual([
      { from: A, to: B },
      { from: B, to: C },
    ]);
  });
});

describe('the waypoints of segments that need routing', () => {
  const W1 = createWaypoint(waypointId('w1'));
  const W2 = createWaypoint(waypointId('w2'));
  const W3 = createWaypoint(waypointId('w3'));

  /** `route` with `waypoint` on the inner point of the line from `from` (see lineBetween). */
  function withInnerWaypoint(route: Route, from: ControlPoint, waypoint: Waypoint): Route {
    return setWaypoint(route, { control: from.id, offset: 1 }, waypoint);
  }

  /** The waypoint on the inner point of the line between `from` and `to`. */
  function placed(waypoint: Waypoint, from: ControlPoint, to: ControlPoint) {
    return { waypoint, position: lineBetween(from, to)[1] };
  }

  /** A route through A, B and C with W1 between A and B, and W2 between B and C. */
  function routeWithWaypoints(): Route {
    return withInnerWaypoint(withInnerWaypoint(routedRoute(A, B, C), A, W1), B, W2);
  }

  it('a new segment keeps none', () => {
    const route = addControlPoint(routedRoute(A), B);

    expect(route.segments[0]).toEqual({ geometry: null, keptWaypoints: [] });
  });

  it('moving a point keeps the waypoints of both its old lines', () => {
    const route = moveControlPoint(routeWithWaypoints(), B.id, at(0, 0));

    expect(route.segments).toEqual([
      { geometry: null, keptWaypoints: [placed(W1, A, B)] },
      { geometry: null, keptWaypoints: [placed(W2, B, C)] },
    ]);
  });

  it('moving a point again still keeps them', () => {
    const once = moveControlPoint(routeWithWaypoints(), B.id, at(0, 0));

    const twice = moveControlPoint(once, B.id, at(1, 1));

    expect(twice.segments).toEqual(once.segments);
  });

  it('removing a point in between keeps the waypoints of both lines, in order', () => {
    const route = setWaypoint(routeWithWaypoints(), { control: B.id, offset: 0 }, W3);

    const after = removeControlPoint(route, B.id);

    // B's own waypoint goes with B.
    expect(after.segments).toEqual([
      { geometry: null, keptWaypoints: [placed(W1, A, B), placed(W2, B, C)] },
    ]);
  });

  it('removing the first point drops the waypoints of its line', () => {
    const after = removeControlPoint(routeWithWaypoints(), A.id);

    expect(routeWaypoints(after)).toEqual([placed(W2, B, C)]);
  });

  it('moving a point does not keep proposed waypoints: the new line brings its own', () => {
    const proposal = createWaypoint(waypointId('p1'), { status: 'proposed' });
    const route = withInnerWaypoint(routedRoute(A, B, C), B, proposal);

    const after = moveControlPoint(route, C.id, at(0, 0));

    expect(after.segments[1]).toEqual({ geometry: null, keptWaypoints: [] });
  });

  it('removing a point in between does not keep proposed waypoints', () => {
    const proposal = createWaypoint(waypointId('p1'), { status: 'proposed' });
    // W2 between B and C is replaced by a proposal.
    const route = withInnerWaypoint(withInnerWaypoint(routedRoute(A, B, C), A, W1), B, proposal);

    const after = removeControlPoint(route, B.id);

    expect(after.segments).toEqual([{ geometry: null, keptWaypoints: [placed(W1, A, B)] }]);
  });

  it('the kept waypoints are still listed, at their old positions', () => {
    const route = moveControlPoint(routeWithWaypoints(), C.id, at(0, 0));

    expect(routeWaypoints(route)).toEqual([placed(W1, A, B), placed(W2, B, C)]);
  });
});
