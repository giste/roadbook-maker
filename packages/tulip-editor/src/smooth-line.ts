// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * How far the control points of a curved road reach towards the neighbours of each point, as a
 * fraction of the distance between them, as in Roadbook Navigator. 0 would draw straight
 * segments.
 */
const SMOOTHNESS = 0.2;

/** How many points each curved segment is drawn with: enough to look smooth on a tulip. */
const POINTS_PER_SEGMENT = 12;

/** A point on the canvas. */
interface Point {
  readonly x: number;
  readonly y: number;
}

/**
 * The line a road is drawn along, as Roadbook Navigator draws it: smooth, through every one of
 * `points`, without corners. Two points give a straight line. With more, each point is joined to
 * the next by a curve whose control points follow the direction from the point before to the
 * point after, scaled by {@link SMOOTHNESS}; the first and last segments have no neighbour on one
 * side, so they are quadratic curves, and the others cubic.
 *
 * The curves are given as many points close together (a polyline), so the line can be drawn,
 * dashed, outlined and ended like a straight one.
 *
 * @param points - The road's points, as `roadPoints` gives them: a flat list `[x1, y1, …]`, at
 *   least two.
 * @returns The line, as a flat list of points, starting and ending where `points` do.
 */
export function smoothLine(points: readonly number[]): number[] {
  const line = toPoints(points);
  if (line.length <= 2) return [...points];

  const result: Point[] = [line[0] as Point];
  const last = line.length - 2;
  for (let i = 0; i <= last; i++) {
    const current = line[i] as Point;
    const next = line[i + 1] as Point;
    const previous = line[i - 1];
    const afterNext = line[i + 2];
    // The control point leaving `current`, and the one arriving at `next`, when they have the
    // neighbours they need.
    const leaving = previous && add(current, scale(subtract(next, previous), SMOOTHNESS));
    const arriving = afterNext && subtract(next, scale(subtract(afterNext, current), SMOOTHNESS));
    for (let step = 1; step <= POINTS_PER_SEGMENT; step++) {
      const t = step / POINTS_PER_SEGMENT;
      result.push(
        leaving && arriving
          ? cubic(current, leaving, arriving, next, t)
          : quadratic(current, leaving ?? arriving ?? current, next, t),
      );
    }
  }
  return result.flatMap(({ x, y }) => [x, y]);
}

/** The point at `t` (0 to 1) of a quadratic Bézier curve from `a` to `b`, bent towards `c`. */
function quadratic(a: Point, c: Point, b: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
    y: u * u * a.y + 2 * u * t * c.y + t * t * b.y,
  };
}

/** The point at `t` (0 to 1) of a cubic Bézier curve from `a` to `b`, bent by `c1` and `c2`. */
function cubic(a: Point, c1: Point, c2: Point, b: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x,
    y: u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * b.y,
  };
}

/** The points of a flat list. */
function toPoints(flat: readonly number[]): Point[] {
  const points: Point[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    points.push({ x: flat[i] ?? 0, y: flat[i + 1] ?? 0 });
  }
  return points;
}

function add(a: Point, b: Point): Point {
  return { x: a.x + b.x, y: a.y + b.y };
}

function subtract(a: Point, b: Point): Point {
  return { x: a.x - b.x, y: a.y - b.y };
}

function scale(point: Point, factor: number): Point {
  return { x: point.x * factor, y: point.y * factor };
}
