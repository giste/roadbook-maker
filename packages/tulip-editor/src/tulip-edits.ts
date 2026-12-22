// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  type CanvasPoint,
  type Road,
  type RoadRef,
  TULIP_CANVAS,
  type Tulip,
  wholeCanvasPoint,
} from '@roadbook-maker/core';

/** One of the two ends of a road: where it starts or where it ends. */
export type RoadEnd = 'start' | 'end';

/** One end of a road of a tulip. */
export interface RoadEndRef {
  readonly road: RoadRef;
  readonly end: RoadEnd;
}

/** The handle at index `handle` of a road of a tulip. */
export interface HandleRef {
  readonly road: RoadRef;
  readonly handle: number;
}

/**
 * A point of a road the user can drag: one of its ends or one of its handles. They are told
 * apart by their fields: only a {@link HandleRef} has `handle`.
 */
export type RoadPointRef = RoadEndRef | HandleRef;

/**
 * A copy of `tulip` where the point `ref` of a road, an end or a handle, is at `point`, a point
 * of the canvas as the pointer gives it.
 */
export function withRoadPointMoved(tulip: Tulip, ref: RoadPointRef, point: CanvasPoint): Tulip {
  return 'handle' in ref ? withHandleMoved(tulip, ref, point) : withRoadEndMoved(tulip, ref, point);
}

/**
 * A copy of `tulip` where the handle `ref` is at `point`, a point of the canvas as the pointer
 * gives it. With no such road or handle, the copy has the same roads.
 */
export function withHandleMoved(tulip: Tulip, ref: HandleRef, point: CanvasPoint): Tulip {
  const moved = (road: Road): Road => ({
    ...road,
    handles: road.handles.map((handle, i) => (i === ref.handle ? fromJunction(point) : handle)),
  });
  if (ref.road.kind === 'roadOut') {
    return { ...tulip, track: { ...tulip.track, roadOut: moved(tulip.track.roadOut) } };
  }
  const { index } = ref.road;
  return { ...tulip, roads: tulip.roads.map((road, i) => (i === index ? moved(road) : road)) };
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
 * the junction, in whole units (core's `wholeCanvasPoint`).
 */
function fromJunction(point: CanvasPoint): CanvasPoint {
  const { junction } = TULIP_CANVAS;
  return wholeCanvasPoint({ x: point.x - junction.x, y: point.y - junction.y });
}
