// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { type ControlPoint, controlPointId } from './control-point';
import { distanceInMetres } from './geo-distance';
import { type GeoPoint, geoPoint } from './geo-point';
import { routeWaypoints, setWaypoint } from './route-waypoints';
import { createWaypoint, type Waypoint, waypointId } from './waypoint';
import {
  addControlPoint,
  EMPTY_ROUTE,
  isInnerIndex,
  WAYPOINT_MATCH_METRES,
  moveControlPoint,
  pendingSegments,
  removeControlPoint,
  replaceSegment,
  type Route,
  setSegmentGeometry,
} from './route';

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

describe('setSegmentGeometry', () => {
  /** A route through A, B and C whose segments both need routing. */
  function pendingRoute(): Route {
    return addControlPoint(addControlPoint(addControlPoint(EMPTY_ROUTE, A), B), C);
  }

  it('gives the segment between the two points its line', () => {
    const line = lineBetween(B, C);

    const route = setSegmentGeometry(pendingRoute(), { from: B, to: C }, line);

    expect(route.segments[1]?.geometry).toEqual(line.map((position) => ({ position })));
    expect(pendingSegments(route)).toEqual([{ from: A, to: B }]);
  });

  it('ignores a line for a point that moved after it was asked for', () => {
    const route = moveControlPoint(pendingRoute(), B.id, at(0, 0));

    expect(setSegmentGeometry(route, { from: B, to: C }, lineBetween(B, C))).toBe(route);
  });

  it('ignores a line for a segment that no longer exists', () => {
    const route = removeControlPoint(pendingRoute(), B.id);

    expect(setSegmentGeometry(route, { from: A, to: B }, lineBetween(A, B))).toBe(route);
  });

  it('ignores a line for a segment that is already routed', () => {
    const route = routedRoute(A, B);

    expect(setSegmentGeometry(route, { from: A, to: B }, lineBetween(A, B))).toBe(route);
  });

  it('ignores a line asked for in the opposite direction', () => {
    const route = pendingRoute();

    expect(setSegmentGeometry(route, { from: B, to: A }, lineBetween(B, A))).toBe(route);
  });
});

describe('the waypoints of segments that need routing', () => {
  const W1 = createWaypoint(waypointId('w1'));
  const W2 = createWaypoint(waypointId('w2'));
  const W3 = createWaypoint(waypointId('w3'));

  /** `route` with `waypoint` on the inner point of segment `segment` (see lineBetween). */
  function withInnerWaypoint(route: Route, segment: number, waypoint: Waypoint): Route {
    return setWaypoint(route, { kind: 'calculated', segment, index: 1 }, waypoint);
  }

  /** The waypoint on the inner point of the line between `from` and `to`. */
  function placed(waypoint: Waypoint, from: ControlPoint, to: ControlPoint) {
    return { waypoint, position: lineBetween(from, to)[1] };
  }

  /** A route through A, B and C with W1 between A and B, and W2 between B and C. */
  function routeWithWaypoints(): Route {
    return withInnerWaypoint(withInnerWaypoint(routedRoute(A, B, C), 0, W1), 1, W2);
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
    const route = setWaypoint(routeWithWaypoints(), { kind: 'controlPoint', id: B.id }, W3);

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
    const route = withInnerWaypoint(routedRoute(A, B, C), 1, proposal);

    const after = moveControlPoint(route, C.id, at(0, 0));

    expect(after.segments[1]).toEqual({ geometry: null, keptWaypoints: [] });
  });

  it('removing a point in between does not keep proposed waypoints', () => {
    const proposal = createWaypoint(waypointId('p1'), { status: 'proposed' });
    // W2 between B and C is replaced by a proposal.
    const route = withInnerWaypoint(withInnerWaypoint(routedRoute(A, B, C), 0, W1), 1, proposal);

    const after = removeControlPoint(route, B.id);

    expect(after.segments).toEqual([{ geometry: null, keptWaypoints: [placed(W1, A, B)] }]);
  });

  it('the kept waypoints are still listed, at their old positions', () => {
    const route = moveControlPoint(routeWithWaypoints(), C.id, at(0, 0));

    expect(routeWaypoints(route)).toEqual([placed(W1, A, B), placed(W2, B, C)]);
  });
});

describe('setSegmentGeometry with kept waypoints', () => {
  const W1 = createWaypoint(waypointId('w1'));
  const W2 = createWaypoint(waypointId('w2'));
  const MOVED_B: ControlPoint = { ...B, position: at(0, 0) };
  // The inner point of the old line from A to B, where W1 is.
  const OLD = lineBetween(A, B)[1] ?? at(0, 0);

  /** Like OLD, `metres` further north (0.00001 degrees of latitude is about 1.1 m). */
  function northOfOld(metres: number): GeoPoint {
    return at(OLD.lon, OLD.lat + metres / 111_195);
  }

  /** A route through A and B with W1 on the inner point, then B moved: W1 is kept. */
  function movedRoute(): Route {
    const route = setWaypoint(routedRoute(A, B), { kind: 'calculated', segment: 0, index: 1 }, W1);
    return moveControlPoint(route, B.id, MOVED_B.position);
  }

  /** The new line from A to MOVED_B through `inner`, given to the moved route. */
  function routedThrough(route: Route, ...inner: GeoPoint[]): Route {
    const line = [A.position, ...inner, MOVED_B.position];
    return setSegmentGeometry(route, { from: A, to: MOVED_B }, line);
  }

  it('moves a kept waypoint to the point at the same position, with the same id', () => {
    const route = routedThrough(movedRoute(), at(-3.69, 40.41), OLD, at(-3.6, 40.3));

    expect(route.segments[0]?.geometry?.[2]).toEqual({ position: OLD, waypoint: W1 });
    expect(routeWaypoints(route)).toEqual([{ waypoint: W1, position: OLD }]);
  });

  it('moves it to the nearest point within the tolerance', () => {
    const route = routedThrough(movedRoute(), northOfOld(4), northOfOld(2), northOfOld(20));

    expect(routeWaypoints(route)).toEqual([{ waypoint: W1, position: northOfOld(2) }]);
  });

  it('drops it when the line passes further away: its road is no longer on the route', () => {
    const route = routedThrough(movedRoute(), at(-3.69, 40.41), at(-3.6, 40.3));

    expect(routeWaypoints(route)).toEqual([]);
  });

  describe('on a straight road, where no point of the line is near enough', () => {
    // About 85 m west and east of OLD: the line passes through OLD with no point near it.
    const WEST = at(OLD.lon - 0.001, OLD.lat);
    const EAST = at(OLD.lon + 0.001, OLD.lat);

    it('inserts a new point for it on the line', () => {
      const line = routedThrough(movedRoute(), WEST, EAST).segments[0]?.geometry ?? [];
      const inserted = line[2];

      expect(line).toHaveLength(5);
      expect([line[1]?.position, line[3]?.position]).toEqual([WEST, EAST]);
      expect(inserted?.waypoint).toEqual(W1);
      expect(distanceInMetres(inserted?.position ?? at(0, 0), OLD)).toBeLessThan(1);
    });

    it('drops it when that place is an end of the line', () => {
      const route = setWaypoint(
        routedRoute(A, B),
        { kind: 'calculated', segment: 0, index: 1 },
        W1,
      );
      // B moves just north of W1's place, and the new line comes to it from the north: the
      // nearest place of the line is its end.
      const end = northOfOld(WAYPOINT_MATCH_METRES - 1);
      const moved = moveControlPoint(route, B.id, end);

      const routed = setSegmentGeometry(moved, { from: A, to: { ...B, position: end } }, [
        A.position,
        northOfOld(500),
        end,
      ]);

      expect(routeWaypoints(routed)).toEqual([]);
    });

    it('still proposes waypoints on the points the router suggested', () => {
      const FAR = at(-3.6, 40.3);
      const line = [A.position, WEST, EAST, FAR, MOVED_B.position];

      const routed = setSegmentGeometry(movedRoute(), { from: A, to: MOVED_B }, line, {
        indexes: [3],
        newId: () => waypointId('p1'),
      });

      expect(routed.segments[0]?.geometry?.[4]).toEqual({
        position: FAR,
        waypoint: createWaypoint(waypointId('p1'), { status: 'proposed' }),
      });
    });
  });

  it('never puts it on an end of the line, which meets a control point', () => {
    const route = setWaypoint(routedRoute(A, B), { kind: 'calculated', segment: 0, index: 1 }, W1);
    // B moves onto W1's point, so the new line ends there.
    const moved = moveControlPoint(route, B.id, OLD);

    const routed = setSegmentGeometry(moved, { from: A, to: { ...B, position: OLD } }, [
      A.position,
      at(-3.69, 40.41),
      OLD,
    ]);

    expect(routeWaypoints(routed)).toEqual([]);
  });

  it('moves the waypoints of a joined segment, each onto its own point, in order', () => {
    let route = setWaypoint(routedRoute(A, B, C), { kind: 'calculated', segment: 0, index: 1 }, W1);
    route = setWaypoint(route, { kind: 'calculated', segment: 1, index: 1 }, W2);
    // Removing B joins both lines into one segment that keeps W1 and W2.
    route = removeControlPoint(route, B.id);
    const nearW1 = lineBetween(A, B)[1] ?? at(0, 0);
    const nearW2 = lineBetween(B, C)[1] ?? at(0, 0);

    const routed = setSegmentGeometry(route, { from: A, to: C }, [
      A.position,
      nearW1,
      nearW2,
      C.position,
    ]);

    expect(routeWaypoints(routed)).toEqual([
      { waypoint: W1, position: nearW1 },
      { waypoint: W2, position: nearW2 },
    ]);
  });
});

describe('setSegmentGeometry with proposals', () => {
  // A line from A to B with four inner points, about 1.1 km apart.
  const LINE = [
    A.position,
    at(-3.69, 40.41),
    at(-3.68, 40.42),
    at(-3.67, 40.43),
    at(-3.66, 40.44),
    B.position,
  ];

  /** Makes ids p1, p2, … in order, like the editor's id generator. */
  function idMaker() {
    let count = 0;
    return () => waypointId(`p${String(++count)}`);
  }

  /** A route through A and B whose segment needs routing. */
  function pendingRoute(): Route {
    return addControlPoint(addControlPoint(EMPTY_ROUTE, A), B);
  }

  /** The line given to `route` with these suggestions. */
  function routedWith(route: Route, indexes: number[], line = LINE): Route {
    return setSegmentGeometry(route, { from: A, to: B }, line, { indexes, newId: idMaker() });
  }

  /** A proposed waypoint with the id `id`. */
  function proposed(id: string): Waypoint {
    return createWaypoint(waypointId(id), { status: 'proposed' });
  }

  it('puts a proposed waypoint on each suggested point, in route order', () => {
    const route = routedWith(pendingRoute(), [1, 3]);

    expect(routeWaypoints(route)).toEqual([
      { waypoint: proposed('p1'), position: LINE[1] },
      { waypoint: proposed('p2'), position: LINE[3] },
    ]);
  });

  it('proposes none without suggestions', () => {
    const route = setSegmentGeometry(pendingRoute(), { from: A, to: B }, LINE);

    expect(routeWaypoints(route)).toEqual([]);
  });

  it.each([
    { case: 'the start of the line', index: 0 },
    { case: 'the end of the line', index: LINE.length - 1 },
    { case: 'a point past the end', index: LINE.length },
    { case: 'a negative index', index: -1 },
  ])('skips $case', ({ index }) => {
    expect(routeWaypoints(routedWith(pendingRoute(), [index]))).toEqual([]);
  });

  it('skips a suggestion near a waypoint the segment kept', () => {
    const W1 = createWaypoint(waypointId('w1'));
    let route = setWaypoint(routedRoute(A, B), { kind: 'calculated', segment: 0, index: 1 }, W1);
    route = moveControlPoint(route, B.id, B.position);
    const old = lineBetween(A, B)[1] ?? at(0, 0);
    // A point 2 m north of where W1 was, next to the one W1 moves onto.
    const nearOld = at(old.lon, old.lat + 2 / 111_195);
    const line = [A.position, old, nearOld, B.position];

    const routed = routedWith(route, [2], line);

    expect(routeWaypoints(routed)).toEqual([{ waypoint: W1, position: old }]);
  });

  it('skips a suggestion near a control point that is a waypoint', () => {
    const W1 = createWaypoint(waypointId('w1'));
    const route = setWaypoint(pendingRoute(), { kind: 'controlPoint', id: A.id }, W1);
    // A point 2 m north of A.
    const nearA = at(A.position.lon, A.position.lat + 2 / 111_195);
    const line = [A.position, nearA, LINE[2] ?? at(0, 0), B.position];

    const routed = setSegmentGeometry(route, { from: { ...A, waypoint: W1 }, to: B }, line, {
      indexes: [1, 2],
      newId: idMaker(),
    });

    expect(routeWaypoints(routed)).toEqual([
      { waypoint: W1, position: A.position },
      { waypoint: proposed('p1'), position: LINE[2] },
    ]);
  });

  it('keeps only the first of two suggestions near each other', () => {
    const first = LINE[2] ?? at(0, 0);
    const second = at(first.lon, first.lat + 2 / 111_195);
    const line = [A.position, LINE[1] ?? at(0, 0), first, second, B.position];

    const route = routedWith(pendingRoute(), [2, 3], line);

    expect(routeWaypoints(route)).toEqual([{ waypoint: proposed('p1'), position: first }]);
  });
});
