// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  EMPTY_ROUTE,
  geoPoint,
  type GeoPoint,
  pendingSegments,
  routeWaypoints,
  serializeRoute,
  waypointId,
} from '@roadbook-maker/core';
import { describe, expect, it } from 'vitest';

import { createRouteStore } from './route-store';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const A = at(-3.7, 40.4);
const B = at(-3.6, 40.5);
const C = at(-3.5, 40.6);

/** A route store whose ids are `id-1`, `id-2`, and so on, in the order they are made. */
function newStore() {
  let count = 0;
  return createRouteStore({ newId: () => `id-${String(++count)}` });
}

/** A route store with a control point at each of `positions`, in order. */
function storeWith(...positions: GeoPoint[]) {
  const store = newStore();
  for (const position of positions) store.getState().addControlPoint(position);
  return store;
}

/** The id of the control point at `index` of the store's route. */
function pointId(store: ReturnType<typeof newStore>, index: number) {
  const point = store.getState().route.controlPoints[index];
  if (point === undefined) throw new Error(`No control point at ${String(index)}`);
  return point.id;
}

/**
 * Routes the store's first pending segment along `line`, from its start to its end, with
 * the router's `suggestedWaypoints` (indexes into the whole line, ends included).
 */
function routeFirstSegment(
  store: ReturnType<typeof newStore>,
  line: GeoPoint[],
  suggestedWaypoints: number[] = [],
) {
  const [ends] = pendingSegments(store.getState().route);
  if (ends === undefined) throw new Error('No segment needs routing');
  const coordinates = [ends.from.position, ...line, ends.to.position];
  store.getState().applyRouting(ends, { coordinates, suggestedWaypoints });
}

describe('createRouteStore', () => {
  it('starts with an empty route and no dropped waypoints', () => {
    const { route, droppedCount } = newStore().getState();

    expect(route).toBe(EMPTY_ROUTE);
    expect(droppedCount).toBe(0);
  });
});

describe('addControlPoint', () => {
  it('adds the point at the end, with a new id', () => {
    const store = storeWith(A, B);

    const { controlPoints } = store.getState().route;

    expect(controlPoints.map((point) => point.position)).toEqual([A, B]);
    // Each point takes an id, then its automatic waypoint takes the next one.
    expect(controlPoints.map((point) => point.id)).toEqual(['id-1', 'id-3']);
  });

  it('moves the automatic waypoint to the new last point', () => {
    const store = storeWith(A, B, C);

    const waypoints = store.getState().route.controlPoints.map((point) => point.waypoint);

    expect(waypoints.map((waypoint) => waypoint?.automatic)).toEqual([true, undefined, true]);
  });
});

describe('moveControlPoint', () => {
  it('moves the point, and marks its waypoint for review', () => {
    const store = storeWith(A, B);

    store.getState().moveControlPoint(pointId(store, 1), C);

    const point = store.getState().route.controlPoints[1];
    expect(point?.position).toEqual(C);
    expect(point?.waypoint?.status).toBe('needsReview');
  });
});

describe('removeControlPoint', () => {
  it('removes the point, and gives the new last point an automatic waypoint', () => {
    const store = storeWith(A, B, C);

    store.getState().removeControlPoint(pointId(store, 2));

    const { controlPoints } = store.getState().route;
    expect(controlPoints.map((point) => point.position)).toEqual([A, B]);
    expect(controlPoints[1]?.waypoint?.automatic).toBe(true);
  });
});

describe('setWaypoint and removeWaypoint', () => {
  it('makes a point a waypoint made by the user, with a new id, and a plain point again', () => {
    const store = storeWith(A, B, C);
    const ref = { kind: 'controlPoint', id: pointId(store, 1) } as const;

    store.getState().setWaypoint(ref);
    const waypoint = store.getState().route.controlPoints[1]?.waypoint;
    expect(waypoint).toEqual({ id: 'id-7', status: 'confirmed', automatic: false });

    store.getState().removeWaypoint(waypointId('id-7'));
    expect(store.getState().route.controlPoints[1]?.waypoint).toBeUndefined();
  });

  it('gives an end a new automatic waypoint when its waypoint is removed', () => {
    const store = storeWith(A, B);
    const before = store.getState().route.controlPoints[0]?.waypoint;
    if (before === undefined) throw new Error('The first point has no waypoint');

    store.getState().removeWaypoint(before.id);

    const after = store.getState().route.controlPoints[0]?.waypoint;
    expect(after?.automatic).toBe(true);
    expect(after?.id).not.toBe(before.id);
  });
});

describe('toggleWaypoint', () => {
  it('makes a point in between a waypoint, then a plain point again', () => {
    const store = storeWith(A, B, C);
    const ref = { kind: 'controlPoint', id: pointId(store, 1) } as const;

    store.getState().toggleWaypoint(ref);
    expect(store.getState().route.controlPoints[1]?.waypoint?.automatic).toBe(false);

    store.getState().toggleWaypoint(ref);
    expect(store.getState().route.controlPoints[1]?.waypoint).toBeUndefined();
  });

  it('toggles a calculated point', () => {
    const store = storeWith(A, B);
    routeFirstSegment(store, [at(-3.65, 40.45)]);
    const ref = { kind: 'calculated', segment: 0, index: 1 } as const;

    store.getState().toggleWaypoint(ref);

    expect(store.getState().route.segments[0]?.geometry?.[1]?.waypoint).toBeDefined();
  });

  it('leaves the waypoints of the ends as they are', () => {
    const store = storeWith(A, B);
    const before = store.getState().route;

    store.getState().toggleWaypoint({ kind: 'controlPoint', id: pointId(store, 0) });
    store.getState().toggleWaypoint({ kind: 'controlPoint', id: pointId(store, 1) });

    expect(store.getState().route).toBe(before);
  });
});

describe('markWaypointReviewed', () => {
  it('clears the review of a waypoint whose point moved', () => {
    const store = storeWith(A, B);
    store.getState().moveControlPoint(pointId(store, 1), C);
    const waypoint = store.getState().route.controlPoints[1]?.waypoint;
    if (waypoint === undefined) throw new Error('The last point has no waypoint');

    store.getState().markWaypointReviewed(waypoint.id);

    expect(store.getState().route.controlPoints[1]?.waypoint?.status).toBe('confirmed');
  });
});

describe('addWaypointOnLine', () => {
  it('inserts a waypoint made by the user on the line, and returns its point', () => {
    const store = storeWith(A, B);
    routeFirstSegment(store, []);

    const placed = store.getState().addWaypointOnLine(0, at(-3.65, 40.45));

    const line = store.getState().route.segments[0]?.geometry ?? [];
    expect(line).toHaveLength(3);
    expect(placed).toEqual({ segment: 0, index: 1, position: line[1]?.position });
    expect(line[1]?.waypoint).toMatchObject({ status: 'confirmed', automatic: false });
  });

  it('puts it on the point already at that place', () => {
    const store = storeWith(A, B);
    const middle = at(-3.65, 40.45);
    routeFirstSegment(store, [middle]);

    const placed = store.getState().addWaypointOnLine(0, middle);

    expect(placed).toEqual({ segment: 0, index: 1, position: middle });
    expect(store.getState().route.segments[0]?.geometry).toHaveLength(3);
  });

  it('changes nothing and returns undefined on a segment that needs routing', () => {
    const store = storeWith(A, B);
    const before = store.getState().route;

    expect(store.getState().addWaypointOnLine(0, at(-3.65, 40.45))).toBeUndefined();
    expect(store.getState().route).toBe(before);
  });
});

describe('moveRoutePoint', () => {
  it('moves a calculated point, keeps the segment routed and marks its waypoint for review', () => {
    const store = storeWith(A, B);
    routeFirstSegment(store, [at(-3.65, 40.45)]);
    store.getState().setWaypoint({ kind: 'calculated', segment: 0, index: 1 });
    const target = at(-3.66, 40.46);

    store.getState().moveRoutePoint(0, 1, target);

    const { route } = store.getState();
    expect(route.segments[0]?.geometry?.[1]).toMatchObject({
      position: target,
      waypoint: { status: 'needsReview' },
    });
    expect(pendingSegments(route)).toEqual([]);
  });
});

describe('deleteRoutePoint', () => {
  it('deletes a calculated point and its waypoint, and keeps the segment routed', () => {
    const store = storeWith(A, B);
    routeFirstSegment(store, [at(-3.65, 40.45)]);
    store.getState().setWaypoint({ kind: 'calculated', segment: 0, index: 1 });

    store.getState().deleteRoutePoint(0, 1);

    const { route } = store.getState();
    expect(route.segments[0]?.geometry?.map((point) => point.position)).toEqual([A, B]);
    expect(routeWaypoints(route)).toHaveLength(2);
    expect(pendingSegments(route)).toEqual([]);
  });
});

describe('insertRoutePoint', () => {
  it('inserts a plain point on the line, and returns it', () => {
    const store = storeWith(A, B);
    routeFirstSegment(store, []);

    const inserted = store.getState().insertRoutePoint(0, at(-3.65, 40.45));

    const line = store.getState().route.segments[0]?.geometry ?? [];
    expect(inserted).toEqual({ kind: 'calculated', segment: 0, index: 1 });
    expect(line).toHaveLength(3);
    expect(line[1]?.waypoint).toBeUndefined();
  });

  it('returns the point already at that place, inserting none', () => {
    const store = storeWith(A, B);
    const middle = at(-3.65, 40.45);
    routeFirstSegment(store, [middle]);
    const before = store.getState().route;

    const inserted = store.getState().insertRoutePoint(0, middle);

    expect(inserted).toEqual({ kind: 'calculated', segment: 0, index: 1 });
    expect(store.getState().route).toBe(before);
  });

  it('changes nothing and returns undefined on a segment that needs routing', () => {
    const store = storeWith(A, B);
    const before = store.getState().route;

    expect(store.getState().insertRoutePoint(0, at(-3.65, 40.45))).toBeUndefined();
    expect(store.getState().route).toBe(before);
  });
});

describe('acceptWaypoint', () => {
  it('confirms a proposed waypoint', () => {
    const store = storeWith(A, B);
    routeFirstSegment(store, [at(-3.65, 40.45)], [1]);
    const proposal = store.getState().route.segments[0]?.geometry?.[1]?.waypoint;
    if (proposal === undefined) throw new Error('No proposed waypoint');

    store.getState().acceptWaypoint(proposal.id);

    const waypoint = store.getState().route.segments[0]?.geometry?.[1]?.waypoint;
    expect(waypoint).toEqual({ ...proposal, status: 'confirmed' });
  });
});

describe('applyRouting', () => {
  it('gives the segment its line, dropping no waypoints', () => {
    const store = storeWith(A, B);
    const middle = at(-3.65, 40.45);

    routeFirstSegment(store, [middle]);

    const { route, droppedCount } = store.getState();
    expect(route.segments[0]?.geometry?.map((point) => point.position)).toEqual([A, middle, B]);
    expect(droppedCount).toBe(0);
  });

  it('proposes a waypoint, with a new id, at each point the router suggests', () => {
    const store = storeWith(A, B);
    const first = at(-3.68, 40.42);
    const second = at(-3.64, 40.47);

    routeFirstSegment(store, [first, second], [2]);

    const inner = routeWaypoints(store.getState().route).slice(1, -1);
    expect(inner).toEqual([
      { waypoint: { id: 'id-5', status: 'proposed', automatic: false }, position: second },
    ]);
  });

  it('counts the waypoints the new line drops, until the count is cleared', () => {
    const store = storeWith(A, B);
    routeFirstSegment(store, [at(-3.65, 40.45)]);
    store.getState().setWaypoint({ kind: 'calculated', segment: 0, index: 1 });
    // Moving B makes the segment need routing again; it keeps its waypoint until then.
    store.getState().moveControlPoint(pointId(store, 1), C);

    // The new line goes far from the waypoint, which is dropped.
    routeFirstSegment(store, [at(-3.4, 40.2)]);
    expect(store.getState().droppedCount).toBe(1);

    store.getState().clearDroppedCount();
    expect(store.getState().droppedCount).toBe(0);
  });

  it('ignores a line for a segment that changed meanwhile', () => {
    const store = storeWith(A, B);
    const [ends] = pendingSegments(store.getState().route);
    if (ends === undefined) throw new Error('No segment needs routing');
    store.getState().moveControlPoint(pointId(store, 1), C);
    const before = store.getState().route;

    store.getState().applyRouting(ends, { coordinates: [A, B], suggestedWaypoints: [1] });

    expect(store.getState().route).toBe(before);
  });
});

describe('openRoadbook', () => {
  /** A store whose ids are UUIDs, as a roadbook file needs. */
  function uuidStoreWith(...positions: GeoPoint[]) {
    let count = 0;
    const store = createRouteStore({
      newId: () => `00000000-0000-4000-8000-${String(++count).padStart(12, '0')}`,
    });
    for (const position of positions) store.getState().addControlPoint(position);
    return store;
  }

  it('replaces the route with the one in the file, and clears the dropped count', () => {
    const saved = uuidStoreWith(A, B, C).getState().route;
    const store = storeWith(A);
    store.setState({ droppedCount: 2 });

    const result = store.getState().openRoadbook(serializeRoute(saved));

    expect(store.getState().route).toEqual(saved);
    expect(store.getState().droppedCount).toBe(0);
    expect(result).toEqual({ ok: true, value: store.getState().route });
  });

  it('gives the ends automatic waypoints if the file has none', () => {
    const point = (id: string, position: GeoPoint) => ({
      id: `00000000-0000-4000-8000-00000000000${id}`,
      position: [position.lon, position.lat],
    });
    const text = JSON.stringify({
      version: 1,
      route: {
        controlPoints: [point('1', A), point('2', B)],
        segments: [{ mode: 'routed', geometry: null, keptWaypoints: [] }],
      },
      waypoints: [],
    });
    const store = newStore();

    store.getState().openRoadbook(text);

    const waypoints = routeWaypoints(store.getState().route).map(({ waypoint }) => waypoint);
    expect(waypoints).toEqual([
      { id: 'id-1', status: 'confirmed', automatic: true },
      { id: 'id-2', status: 'confirmed', automatic: true },
    ]);
  });

  it('keeps the route and returns why when the file cannot be read', () => {
    const store = storeWith(A, B);
    store.setState({ droppedCount: 1 });
    const before = store.getState().route;

    const result = store.getState().openRoadbook('not a roadbook');

    expect(result).toEqual({ ok: false, error: { kind: 'invalidJson' } });
    expect(store.getState().route).toBe(before);
    expect(store.getState().droppedCount).toBe(1);
  });
});
