// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { type CanvasPoint, type Road, TULIP_CANVAS, type Tulip } from '@roadbook-maker/core';

/** One of the two ends of a road: where it starts or where it ends. */
export type RoadEnd = 'start' | 'end';

/**
 * A road of a tulip that the user can select: its way out, or the road at `index` of its other
 * roads. The `kind` tells them apart (a discriminated union).
 */
export type RoadRef =
  { readonly kind: 'roadOut' } | { readonly kind: 'road'; readonly index: number };

/** One end of a road of a tulip. */
export interface RoadEndRef {
  readonly road: RoadRef;
  readonly end: RoadEnd;
}

/**
 * A copy of `tulip` where the end `ref` of a road is at `point`, a point of the canvas as the
 * pointer gives it. The way out always starts at the junction: only its end moves, whichever
 * end `ref` names.
 */
export function withRoadEndMoved(tulip: Tulip, ref: RoadEndRef, point: CanvasPoint): Tulip {
  return ref.road.kind === 'roadOut'
    ? withRoadOutEnd(tulip, point)
    : withRoadMoved(tulip, ref.road.index, ref.end, point);
}

/**
 * A copy of `tulip` whose way out ends at `point`, a point of the canvas, in canvas units from
 * its top-left corner, as the pointer gives it.
 */
export function withRoadOutEnd(tulip: Tulip, point: CanvasPoint): Tulip {
  const roadOut = { ...tulip.track.roadOut, end: fromJunction(point) };
  return { ...tulip, track: { ...tulip.track, roadOut } };
}

/**
 * A copy of `tulip` with one more road, a plain straight track from the junction to `end`, a
 * point of the canvas as the pointer gives it. It has no `start`, so it starts at the junction
 * until the user moves that end too (see {@link withRoadMoved}). It is the last of the roads.
 */
export function withRoadAdded(tulip: Tulip, end: CanvasPoint): Tulip {
  const road: Road = { end: fromJunction(end), type: 'track', handles: [] };
  return { ...tulip, roads: [...tulip.roads, road] };
}

/**
 * A copy of `tulip` where one end of the road at `index` of its other roads is at `point`, a
 * point of the canvas as the pointer gives it. Either end can move: a road need not start at
 * the junction. With no road at `index`, the copy has the same roads.
 */
export function withRoadMoved(
  tulip: Tulip,
  index: number,
  roadEnd: RoadEnd,
  point: CanvasPoint,
): Tulip {
  const roads = tulip.roads.map((road, i) =>
    i === index ? { ...road, [roadEnd]: fromJunction(point) } : road,
  );
  return { ...tulip, roads };
}

/**
 * A point of the canvas, measured from its top-left corner, as a point of a road: relative to
 * the junction, and rounded to whole units. A tulip is a sketch, and whole numbers keep the
 * saved file short.
 */
function fromJunction(point: CanvasPoint): CanvasPoint {
  const { junction } = TULIP_CANVAS;
  return { x: wholeUnits(point.x - junction.x), y: wholeUnits(point.y - junction.y) };
}

/** `value` rounded to a whole number, never `-0` (which `Math.round` gives for -0.4). */
function wholeUnits(value: number): number {
  return Math.round(value) || 0;
}
