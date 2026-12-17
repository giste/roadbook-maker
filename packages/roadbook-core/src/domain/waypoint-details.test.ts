// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { type ControlPoint, controlPointId } from './control-point';
import { distanceInMetres } from './geo-distance';
import { type GeoPoint, geoPoint } from './geo-point';
import { addControlPoint, EMPTY_ROUTE, pendingSegments, type Route } from './route';
import { setSegmentGeometry } from './segment-geometry';
import { setWaypoint } from './route-waypoints';
import { createWaypoint, waypointId } from './waypoint';
import { waypointDetails } from './waypoint-details';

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

/** `metres` rounded down to whole tens of metres, as `waypointDetails` gives them. */
function odometer(metres: number): number {
  return Math.floor(metres / 10) * 10;
}

/** The distance along a line through `points`. */
function along(...points: GeoPoint[]): number {
  return points.slice(1).reduce((sum, point, i) => {
    const before = points[i];
    return before === undefined ? sum : sum + distanceInMetres(before, point);
  }, 0);
}

describe('waypointDetails', () => {
  it('lists no waypoints for an empty route', () => {
    expect(waypointDetails(EMPTY_ROUTE)).toEqual([]);
  });

  it('gives the first waypoint no distance and no turn', () => {
    const [start] = waypointDetails(route({ routed: [true, true] }));

    expect(start).toEqual({
      waypoint: START,
      at: { control: A.id, offset: 0 },
      position: A.position,
      fromPrevious: 0,
      total: 0,
      turn: 0,
      inBearing: undefined,
      outBearing: expect.any(Number) as number,
    });
  });

  it('measures along the lines, across control points that are not waypoints', () => {
    const details = waypointDetails(route({ routed: [true, true] }));
    const length = along(A.position, M1, B.position, M2, C.position);

    expect(details.map((d) => d.waypoint)).toEqual([START, FINISH]);
    expect(details[1]?.total).toBe(odometer(length));
    expect(details[1]?.fromPrevious).toBe(odometer(length));
  });

  it('includes the waypoints of calculated points, in route order', () => {
    const routed = setWaypoint(
      route({ routed: [true, true] }),
      { control: B.id, offset: 1 },
      MIDDLE,
    );

    const details = waypointDetails(routed);

    expect(details.map((d) => d.waypoint)).toEqual([START, MIDDLE, FINISH]);
    expect(details[1]?.at).toEqual({ control: B.id, offset: 1 });
    const toMiddle = along(A.position, M1, B.position, M2);
    expect(details[1]?.total).toBe(odometer(toMiddle));
    expect(details[1]?.fromPrevious).toBe(odometer(toMiddle));
    const toFinish = along(A.position, M1, B.position, M2, C.position);
    expect(details[2]?.total).toBe(odometer(toFinish));
  });

  it('rounds down like an odometer, so the distances from the previous add up to the total', () => {
    const routed = setWaypoint(
      route({ routed: [true, true] }),
      { control: B.id, offset: 1 },
      MIDDLE,
    );

    const [, middle, finish] = waypointDetails(routed);
    if (middle?.total === undefined || finish?.total === undefined) throw new Error('No totals');

    // The difference of the totals shown, not the stretch M2-C rounded down on its own.
    expect(finish.fromPrevious).toBe(finish.total - middle.total);
    expect((middle.fromPrevious ?? NaN) + (finish.fromPrevious ?? NaN)).toBe(finish.total);
  });

  it('still knows the distance between two waypoints after a segment that needs routing', () => {
    // A pending A-B, then B-M2-C routed with waypoints on B and M2.
    let pending = route({ routed: [false, true] });
    pending = setWaypoint(pending, { control: B.id, offset: 0 }, MIDDLE);
    const OTHER = createWaypoint(waypointId('other'));
    pending = setWaypoint(pending, { control: B.id, offset: 1 }, OTHER);

    const details = waypointDetails(pending);

    expect(details.map((d) => d.waypoint)).toEqual([START, MIDDLE, OTHER, FINISH]);
    // B's stretch crosses the pending segment; the totals after it are unknown.
    expect(details[1]).toMatchObject({ fromPrevious: undefined, total: undefined });
    // With no totals, each stretch is rounded down on its own.
    expect(details[2]?.fromPrevious).toBe(odometer(along(B.position, M2)));
    expect(details[2]?.total).toBeUndefined();
    expect(details[3]?.fromPrevious).toBe(odometer(along(M2, C.position)));
  });

  it('does not know the distances after a segment that needs routing', () => {
    const details = waypointDetails(route({ routed: [true, false] }));

    expect(details[0]?.total).toBe(0);
    expect(details[1]).toMatchObject({
      waypoint: FINISH,
      fromPrevious: undefined,
      total: undefined,
    });
  });

  describe('turn', () => {
    // On the equator, the bearings between these points are exactly the cardinal directions.
    const WEST: ControlPoint = { id: controlPointId('west'), position: at(-0.01, 0) };
    const CENTER: ControlPoint = {
      id: controlPointId('center'),
      position: at(0, 0),
      waypoint: MIDDLE,
    };
    const NORTH: ControlPoint = {
      id: controlPointId('north'),
      position: at(0, 0.01),
      waypoint: FINISH,
    };

    /** A route through WEST, CENTER and NORTH, with these lines; `null` needs routing. */
    function turningRoute(lines: readonly [GeoPoint[] | null, GeoPoint[] | null]): Route {
      let result = [WEST, CENTER, NORTH].reduce(addControlPoint, EMPTY_ROUTE);
      pendingSegments(result).forEach((ends, i) => {
        const line = lines[i];
        if (line) result = setSegmentGeometry(result, ends, line);
      });
      return result;
    }

    const toCenter = [WEST.position, CENTER.position];
    const toNorth = [CENTER.position, NORTH.position];

    it('is the angle from the way in to the way out at a control point', () => {
      const [middle] = waypointDetails(turningRoute([toCenter, toNorth]));

      expect(middle?.turn).toBeCloseTo(-90, 3);
    });

    it('is the angle at a calculated point', () => {
      const corner = at(-0.005, 0);
      const turning = setWaypoint(
        turningRoute([[WEST.position, corner, at(-0.005, -0.005), CENTER.position], toNorth]),
        { control: WEST.id, offset: 1 },
        START,
      );

      const [first] = waypointDetails(turning);

      expect(first?.waypoint).toEqual(START);
      expect(first?.turn).toBeCloseTo(90, 3);
    });

    it('is 0 at the last waypoint, which has no way out', () => {
      const details = waypointDetails(turningRoute([toCenter, toNorth]));

      expect(details.at(-1)).toMatchObject({ waypoint: FINISH, turn: 0 });
    });

    it('is unknown when the segment before or after needs routing', () => {
      const [beforePending] = waypointDetails(turningRoute([null, toNorth]));
      const [afterPending] = waypointDetails(turningRoute([toCenter, null]));

      expect(beforePending).toMatchObject({ waypoint: MIDDLE, turn: undefined });
      expect(afterPending).toMatchObject({ waypoint: MIDDLE, turn: undefined });
    });

    it('looks past points at the same position as the waypoint', () => {
      const [middle] = waypointDetails(
        turningRoute([
          [...toCenter, CENTER.position],
          [CENTER.position, ...toNorth],
        ]),
      );

      expect(middle?.turn).toBeCloseTo(-90, 3);
    });

    it('follows the lines when the control point is off the road', () => {
      // The road passes south of the control point.
      const onRoad = at(0, -0.001);
      const [middle] = waypointDetails(
        turningRoute([
          [at(-0.01, -0.001), onRoad],
          [onRoad, at(0.01, -0.001)],
        ]),
      );

      expect(middle?.turn).toBeCloseTo(0, 3);
    });
  });

  describe('bearings', () => {
    // On the equator, the bearings between these points are exactly the cardinal directions.
    const WEST: ControlPoint = {
      id: controlPointId('west'),
      position: at(-0.01, 0),
      waypoint: START,
    };
    const CENTER: ControlPoint = {
      id: controlPointId('center'),
      position: at(0, 0),
      waypoint: MIDDLE,
    };
    const NORTH: ControlPoint = {
      id: controlPointId('north'),
      position: at(0, 0.01),
      waypoint: FINISH,
    };
    const toCenter = [WEST.position, CENTER.position];
    const toNorth = [CENTER.position, NORTH.position];

    /** A route through WEST, CENTER and NORTH, with these lines; `null` needs routing. */
    function bearingRoute(lines: readonly (GeoPoint[] | null)[]): Route {
      let result = [WEST, CENTER, NORTH].reduce(addControlPoint, EMPTY_ROUTE);
      pendingSegments(result).forEach((ends, i) => {
        const line = lines[i];
        if (line) result = setSegmentGeometry(result, ends, line);
      });
      return result;
    }

    /** The `[inBearing, outBearing]` of each waypoint of `route`, in route order. */
    function bearings(route: Route) {
      return waypointDetails(route).map(({ inBearing, outBearing }) => [inBearing, outBearing]);
    }

    /** Checks each bearing against `expected`, to a precision of `digits` decimals. */
    function expectBearings(
      actual: (number | undefined)[][],
      expected: (number | undefined)[][],
      digits = 3,
    ) {
      expect(actual).toHaveLength(expected.length);
      expected.forEach((pair, i) => {
        pair.forEach((value, j) => {
          const bearing = actual[i]?.[j];
          if (value === undefined) expect(bearing).toBeUndefined();
          else expect(bearing).toBeCloseTo(value, digits);
        });
      });
    }

    it('are the directions of the way in and the way out, with none past the ends', () => {
      // East from WEST to CENTER, then north to NORTH.
      expectBearings(bearings(bearingRoute([toCenter, toNorth])), [
        [undefined, 90],
        [90, 0],
        [0, undefined],
      ]);
    });

    it('are measured at a calculated point', () => {
      // From WEST south-east to a corner, then north-east to CENTER.
      const corner = at(-0.005, -0.005);
      const withCorner = setWaypoint(
        bearingRoute([[WEST.position, corner, CENTER.position], toNorth]),
        { control: WEST.id, offset: 1 },
        createWaypoint(waypointId('corner')),
      );

      const [, atCorner] = bearings(withCorner);

      expectBearings([atCorner ?? []], [[135, 45]], 0);
    });

    it('take a segment that needs routing as a straight line', () => {
      expectBearings(bearings(bearingRoute([null, null])), [
        [undefined, 90],
        [90, 0],
        [0, undefined],
      ]);
    });

    it('look past points at the same position as the waypoint', () => {
      const [, middle] = bearings(
        bearingRoute([
          [...toCenter, CENTER.position],
          [CENTER.position, ...toNorth],
        ]),
      );

      expectBearings([middle ?? []], [[90, 0]]);
    });

    it('are unknown for a route of one point, which has no direction', () => {
      const single = addControlPoint(EMPTY_ROUTE, WEST);

      expect(bearings(single)).toEqual([[undefined, undefined]]);
    });
  });
});
