// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * How far a sharp corner may reach, as a multiple of half the width, before it is cut flat:
 * Android's default miter limit, which Roadbook Navigator uses.
 */
const MITER_LIMIT = 4;

/** A point, or a direction, on the canvas. */
interface Vector {
  readonly x: number;
  readonly y: number;
}

/**
 * The outline of a line through `points` stroked `width` wide, with square ends and sharp
 * corners: one closed shape that goes along its left side, across its end, back along its right
 * side and across its start. Roadbook Navigator draws tarmac roads and dual carriageways with
 * it, as Android's `Paint.getFillPath` gives it.
 *
 * A corner sharper than the miter limit allows is cut flat (a bevel), as Android does. Points
 * repeated one after another count once. With fewer than two different points there is no line,
 * and the outline is empty.
 *
 * @param points - The line, as a flat list `[x1, y1, x2, y2, …]`, as Konva takes it.
 * @param width - The width of the stroke, in the same units.
 * @returns The outline, as a flat list of its corners, to draw as a closed Konva line.
 */
export function roadOutline(points: readonly number[], width: number): number[] {
  const line = distinctPoints(points);
  if (line.length < 2) return [];
  const half = width / 2;
  const left: Vector[] = [];
  const right: Vector[] = [];

  line.forEach((point, i) => {
    const before = line[i - 1];
    const after = line[i + 1];
    // The normals of the segments before and after this point: the start and the end have one.
    const normalIn = before === undefined ? undefined : normal(before, point);
    const normalOut = after === undefined ? undefined : normal(point, after);
    const corner = cornerOffsets(normalIn ?? normalOut, normalOut ?? normalIn, half);
    left.push(...corner.map((offset) => add(point, offset)));
    right.push(...corner.map((offset) => add(point, scale(offset, -1))));
  });

  return [...left, ...right.reverse()].flatMap(({ x, y }) => [x, y]);
}

/**
 * The offsets from a point of the line to its left side: one for a sharp corner, where both
 * sides meet, or two for a corner cut flat. `normalIn` and `normalOut` are the unit normals of
 * the segments before and after it; at an end, both are its one segment's.
 */
function cornerOffsets(normalIn: Vector | undefined, normalOut: Vector | undefined, half: number) {
  if (normalIn === undefined || normalOut === undefined) return [];
  // The corner lies along the sum of both normals, at the distance where it is `half` from
  // each segment.
  const sum = add(normalIn, normalOut);
  const length = Math.hypot(sum.x, sum.y);
  const cosHalfAngle = length / 2;
  if (length === 0 || 1 / cosHalfAngle > MITER_LIMIT) {
    return [scale(normalIn, half), scale(normalOut, half)];
  }
  return [scale(sum, half / (length * cosHalfAngle))];
}

/** The points of a flat list, without a point repeated right after itself. */
function distinctPoints(points: readonly number[]): Vector[] {
  const result: Vector[] = [];
  for (let i = 0; i + 1 < points.length; i += 2) {
    const point = { x: points[i] ?? 0, y: points[i + 1] ?? 0 };
    const last = result.at(-1);
    if (last === undefined || last.x !== point.x || last.y !== point.y) result.push(point);
  }
  return result;
}

/**
 * The unit normal of the segment from `from` to `to`, to its left as the line goes. On the
 * canvas y grows downwards, so the left of a line going right is up.
 */
function normal(from: Vector, to: Vector): Vector {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  return { x: dy / length, y: -dx / length };
}

function add(a: Vector, b: Vector): Vector {
  return { x: a.x + b.x, y: a.y + b.y };
}

function scale(vector: Vector, factor: number): Vector {
  return { x: vector.x * factor, y: vector.y * factor };
}
