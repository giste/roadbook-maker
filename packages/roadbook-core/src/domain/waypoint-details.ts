// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { distanceInMetres } from './geo-distance';
import { type GeoPoint, isSamePosition } from './geo-point';
import { bearingInDegrees, turnInDegrees } from './geo-turn';
import { innerPoints, linePositions, type Route, type Segment } from './route';
import type { RoutePointRef } from './route-waypoints';
import type { Waypoint } from './waypoint';

/**
 * A waypoint of a route, with where it is, its distances along the route and its turn. The
 * distances are in metres, rounded down to whole tens of metres (see {@link waypointDetails}).
 */
export interface WaypointDetails {
  readonly waypoint: Waypoint;
  /** Its point, to find it again right away (for example, to select it). */
  readonly at: RoutePointRef;
  readonly position: GeoPoint;
  /**
   * The distance along the route from the previous waypoint, in metres: 0 for the first.
   * When both totals are known, it is this `total` minus the previous one, so the
   * distances from the previous waypoint always add up to the total.
   * `undefined` while a segment before it needs routing.
   */
  readonly fromPrevious: number | undefined;
  /**
   * The distance along the route from the start, in metres: what the odometer's total
   * shows there. `undefined` while a segment before it needs routing.
   */
  readonly total: number | undefined;
  /**
   * The angle of the way out relative to the way in, in degrees, above -180 and up to 180:
   * 0 is straight on, positive is right and negative is left. It is 0 at both ends of the
   * route, which have only one way. `undefined` while a segment next to it needs routing.
   */
  readonly turn: number | undefined;
  /**
   * The compass direction of the way in, as the route arrives at the waypoint, in degrees
   * clockwise from north, above -180 and up to 180. A segment that needs routing counts as
   * the straight line between its control points. `undefined` at the first waypoint, which
   * has no way in.
   */
  readonly inBearing: number | undefined;
  /**
   * The compass direction of the way out, as the route leaves the waypoint: a roadbook's
   * CAP. In degrees as {@link inBearing}, and measured the same way. `undefined` at the last
   * waypoint, which has no way out.
   */
  readonly outBearing: number | undefined;
}

/**
 * The waypoints of `route` in route order, with their distances along the route and
 * their turns: on the control points and on the calculated points of the routed lines.
 *
 * It walks the route once, from the start, adding up the distances between consecutive
 * points of each routed line in two sums: one from the start, for `total`, and one from the
 * last waypoint, for `fromPrevious`, which starts again at each waypoint. The lines are
 * measured as the router gave them, from end to end. A segment that needs routing has no
 * line yet: every `total` after it is unknown until it is routed, but only the
 * `fromPrevious` of the next waypoint, whose stretch crosses it. The waypoints that segment
 * kept are left out until then, as they have no point yet.
 *
 * Like a rally odometer, it rounds the distances down to whole tens of metres (a hundredth
 * of a kilometre), and takes `fromPrevious` as the difference of the rounded totals: rounding
 * each distance on its own could make them not add up to the total.
 *
 * The turn at a waypoint is measured on the routed lines, from the point before it to the
 * point after it.
 */
export function waypointDetails(route: Route): WaypointDetails[] {
  const result: WaypointDetails[] = [];
  for (const stop of waypointStops(route)) {
    const previous = result.at(-1);
    const total = stop.fromStart === undefined ? undefined : odometer(stop.fromStart);
    result.push({
      waypoint: stop.waypoint,
      at: stop.at,
      position: stop.position,
      fromPrevious: odometerFromPrevious(stop, total, previous),
      total,
      turn: stop.turn,
      inBearing: stop.inBearing,
      outBearing: stop.outBearing,
    });
  }
  return result;
}

/** A waypoint met on the walk along the route, with its distances in exact metres. */
interface WaypointStop {
  readonly waypoint: Waypoint;
  readonly at: RoutePointRef;
  readonly position: GeoPoint;
  readonly turn: number | undefined;
  readonly inBearing: number | undefined;
  readonly outBearing: number | undefined;
  /** Metres from the start, or `undefined` if a segment before it needs routing. */
  readonly fromStart: number | undefined;
  /** Metres from the previous waypoint, or `undefined` if a segment in between needs routing. */
  readonly sincePrevious: number | undefined;
}

/**
 * The waypoints of `route` in route order, with their turns and their exact distances: the
 * walk that {@link waypointDetails} rounds.
 */
function waypointStops(route: Route): WaypointStop[] {
  const stops: WaypointStop[] = [];
  // The distance walked from the start, or undefined once a segment needs routing.
  let walked: number | undefined = 0;
  // The distance walked from the last waypoint, or undefined if a segment that needs
  // routing is in between.
  let sincePrevious: number | undefined = 0;

  /** Adds a waypoint with the distances walked so far, and starts the next stretch. */
  function stopAt(stop: Omit<WaypointStop, 'fromStart' | 'sincePrevious'>) {
    stops.push({ ...stop, fromStart: walked, sincePrevious });
    sincePrevious = 0;
  }

  route.controlPoints.forEach((controlPoint, i) => {
    const segment = route.segments[i];
    if (controlPoint.waypoint !== undefined) {
      stopAt({
        waypoint: controlPoint.waypoint,
        at: { control: controlPoint.id, offset: 0 },
        position: controlPoint.position,
        turn: turnBetweenSegments(route.segments[i - 1], segment),
        ...bearingsBetween(segmentPositions(route, i - 1) ?? [], segmentPositions(route, i) ?? []),
      });
    }
    if (segment === undefined) return;
    if (segment.line === null) {
      walked = undefined;
      sincePrevious = undefined;
      return;
    }
    const positions = linePositions(segment);
    const inner = innerPoints(segment);
    // From the second point: each adds its distance from the point before it. The last
    // point meets the next control point, which records its own waypoint.
    for (let index = 1; index < positions.length; index++) {
      const from = positions[index - 1];
      const position = positions[index];
      // Both exist inside the loop's range; the check narrows them for the compiler.
      if (from === undefined || position === undefined) continue;
      const distance = distanceInMetres(from, position);
      if (walked !== undefined) walked += distance;
      if (sincePrevious !== undefined) sincePrevious += distance;
      // Point `index` of the line is inner point `index - 1`; the last point is none.
      const waypoint = inner[index - 1]?.waypoint;
      if (waypoint !== undefined) {
        const wayIn = positions.slice(0, index + 1);
        const wayOut = positions.slice(index);
        stopAt({
          waypoint,
          at: { control: controlPoint.id, offset: index },
          position,
          turn: turnBetween(wayIn, wayOut),
          ...bearingsBetween(wayIn, wayOut),
        });
      }
    }
  });
  return stops;
}

/**
 * The odometer distance of `stop` from the `previous` waypoint: 0 for the first, the
 * difference of the rounded totals when both are known, so they add up, and otherwise the
 * rounded distance walked since the previous waypoint, if it is known.
 */
function odometerFromPrevious(
  stop: WaypointStop,
  total: number | undefined,
  previous: WaypointDetails | undefined,
): number | undefined {
  if (previous === undefined) return 0;
  if (total !== undefined && previous.total !== undefined) return total - previous.total;
  return stop.sincePrevious === undefined ? undefined : odometer(stop.sincePrevious);
}

/**
 * The turn at the control point between two segments: 0 if one does not exist, at the ends
 * of the route, and `undefined` if one needs routing.
 */
function turnBetweenSegments(
  before: Segment | undefined,
  after: Segment | undefined,
): number | undefined {
  if (before === undefined || after === undefined) return 0;
  if (before.line === null || after.line === null) return undefined;
  return turnBetween(linePositions(before), linePositions(after));
}

/**
 * The positions of segment `index` of `route`: its line, or, while it needs routing, the
 * straight line between its control points. `undefined` if there is no such segment.
 */
function segmentPositions(route: Route, index: number): readonly GeoPoint[] | undefined {
  const segment = route.segments[index];
  if (segment === undefined) return undefined;
  if (segment.line !== null) return linePositions(segment);
  const from = route.controlPoints[index];
  const to = route.controlPoints[index + 1];
  return from === undefined || to === undefined ? undefined : [from.position, to.position];
}

/** The points around a waypoint, where the lines `wayIn` and `wayOut` meet. */
interface Neighbours {
  /** The last point of the way in that is not at the waypoint, if any. */
  readonly previous: GeoPoint | undefined;
  /** Where the lines meet: the end of the way in, or the start of the way out. */
  readonly current: GeoPoint | undefined;
  /** The first point of the way out that is not at the waypoint, if any. */
  readonly next: GeoPoint | undefined;
}

/**
 * The points around the waypoint where the line `wayIn` ends and the line `wayOut` starts.
 * It uses the points where the lines meet, not the control point, which can be off the road.
 * Points at that same position give no direction, so it looks past them.
 */
function neighbours(wayIn: readonly GeoPoint[], wayOut: readonly GeoPoint[]): Neighbours {
  const current = wayIn.at(-1) ?? wayOut[0];
  if (current === undefined) return { previous: undefined, current, next: undefined };
  const isElsewhere = (position: GeoPoint) => !isSamePosition(position, current);
  return { previous: wayIn.findLast(isElsewhere), current, next: wayOut.find(isElsewhere) };
}

/**
 * The turn from the end of the line `wayIn` to the start of the line `wayOut`, which meet at
 * a waypoint (see {@link neighbours}). With no point before or after it, the turn is 0.
 */
function turnBetween(wayIn: readonly GeoPoint[], wayOut: readonly GeoPoint[]): number {
  const { previous, current, next } = neighbours(wayIn, wayOut);
  if (previous === undefined || current === undefined || next === undefined) return 0;
  return turnInDegrees(previous, current, next);
}

/**
 * The compass directions of the way in and the way out at the waypoint where `wayIn` meets
 * `wayOut` (see {@link neighbours}). Each is `undefined` when there is no point on its side.
 */
function bearingsBetween(
  wayIn: readonly GeoPoint[],
  wayOut: readonly GeoPoint[],
): Pick<WaypointStop, 'inBearing' | 'outBearing'> {
  const { previous, current, next } = neighbours(wayIn, wayOut);
  return {
    inBearing:
      previous === undefined || current === undefined
        ? undefined
        : bearingInDegrees(previous, current),
    outBearing:
      next === undefined || current === undefined ? undefined : bearingInDegrees(current, next),
  };
}

/**
 * `metres` rounded down to whole tens of metres, a hundredth of a kilometre: the step of a
 * rally odometer, which shows a hundredth only once it has been covered.
 */
function odometer(metres: number): number {
  return Math.floor(metres / 10) * 10;
}
