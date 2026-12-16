// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  addControlPoint,
  type ControlPoint,
  controlPointId,
  createWaypoint,
  EMPTY_ROUTE,
  geoPoint,
  type GeoPoint,
  markForReview,
  pendingSegments,
  type Route,
  setSegmentGeometry,
  setWaypoint,
  waypointId,
} from '@roadbook-maker/core';
import { describe, expect, it } from 'vitest';

import {
  calculatedMapPoints,
  controlPointMarkers,
  ROUTE_MARGIN,
  routeMapBounds,
  segmentLines,
} from './route-map-presenter';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const A: ControlPoint = { id: controlPointId('a'), position: at(-3.7, 40.4) };
const B: ControlPoint = { id: controlPointId('b'), position: at(-3.6, 40.5) };
const C: ControlPoint = { id: controlPointId('c'), position: at(-3.5, 40.6) };
const M1 = at(-3.67, 40.43);
const M2 = at(-3.63, 40.47);

/**
 * A route through A, B and C: the first segment routed through M1 and M2, the second still
 * needing routing.
 */
function partlyRoutedRoute(): Route {
  const route = addControlPoint(addControlPoint(addControlPoint(EMPTY_ROUTE, A), B), C);
  const [first] = pendingSegments(route);
  if (first === undefined) throw new Error('The route has no segment');
  return setSegmentGeometry(route, first, [A.position, M1, M2, B.position]);
}

describe('controlPointMarkers', () => {
  it('has a marker for each control point, numbered from 1', () => {
    const { controlPoints } = partlyRoutedRoute();

    expect(controlPointMarkers(controlPoints)).toEqual([
      { ...A, label: '1', emphasized: false },
      { ...B, label: '2', emphasized: false },
      { ...C, label: '3', emphasized: false },
    ]);
  });

  it('emphasizes the control points that are waypoints', () => {
    const waypoint = createWaypoint(waypointId('w'));
    const route = setWaypoint(partlyRoutedRoute(), { control: B.id, offset: 0 }, waypoint);

    const markers = controlPointMarkers(route.controlPoints);

    expect(markers.map((marker) => marker.emphasized)).toEqual([false, true, false]);
  });

  it('draws a waypoint that needs review as needing attention', () => {
    const waypoint = markForReview(createWaypoint(waypointId('w')));
    const route = setWaypoint(partlyRoutedRoute(), { control: B.id, offset: 0 }, waypoint);

    const [, marker] = controlPointMarkers(route.controlPoints);

    expect(marker).toMatchObject({ emphasized: true, variant: 'attention' });
  });

  it('has no markers for an empty route', () => {
    expect(controlPointMarkers(EMPTY_ROUTE.controlPoints)).toEqual([]);
  });
});

describe('segmentLines', () => {
  it('draws a routed segment along its line, and a pending one dashed and straight', () => {
    const { controlPoints, segments } = partlyRoutedRoute();

    expect(segmentLines(controlPoints, segments)).toEqual([
      { id: 'a>b', segment: 0, coordinates: [A.position, M1, M2, B.position] },
      { id: 'b>c', segment: 1, coordinates: [B.position, C.position], dashed: true },
    ]);
  });

  it('has no lines for a route with one point', () => {
    const { controlPoints, segments } = addControlPoint(EMPTY_ROUTE, A);

    expect(segmentLines(controlPoints, segments)).toEqual([]);
  });
});

describe('calculatedMapPoints', () => {
  it('has the inner points of each routed line, with their references', () => {
    const { controlPoints, segments } = partlyRoutedRoute();

    expect(calculatedMapPoints(controlPoints, segments)).toEqual([
      { id: 'a:1', at: { control: A.id, offset: 1 }, position: M1, emphasized: false },
      { id: 'a:2', at: { control: A.id, offset: 2 }, position: M2, emphasized: false },
    ]);
  });

  it('emphasizes the calculated points that are waypoints', () => {
    const waypoint = createWaypoint(waypointId('w'));
    const ref = { control: A.id, offset: 2 } as const;
    const { controlPoints, segments } = setWaypoint(partlyRoutedRoute(), ref, waypoint);

    const points = calculatedMapPoints(controlPoints, segments);

    expect(points.map((point) => point.emphasized)).toEqual([false, true]);
  });

  it.each([
    { status: 'proposed', variant: 'tentative' },
    { status: 'confirmed', variant: undefined },
    { status: 'needsReview', variant: 'attention' },
  ] as const)('draws a $status waypoint with the variant $variant', ({ status, variant }) => {
    const waypoint = createWaypoint(waypointId('w'), { status });
    const ref = { control: A.id, offset: 1 } as const;
    const { controlPoints, segments } = setWaypoint(partlyRoutedRoute(), ref, waypoint);

    const [point] = calculatedMapPoints(controlPoints, segments);

    expect(point?.variant).toBe(variant);
  });
});

describe('routeMapBounds', () => {
  /** A route through control points at each `[lon, lat]`, whose segments need routing. */
  function routeThrough(...positions: [number, number][]): Route {
    return {
      controlPoints: positions.map(([lon, lat], i) => ({
        id: controlPointId(String(i)),
        position: at(lon, lat),
      })),
      segments: positions.slice(1).map(() => ({ geometry: null, keptWaypoints: [] })),
    };
  }

  it('has no area for an empty route', () => {
    expect(routeMapBounds(EMPTY_ROUTE)).toBeUndefined();
  });

  it('adds ROUTE_MARGIN of the width and height on each side', () => {
    // 1° wide and 0.5° high: 0.1° and 0.05° of margin.
    const bounds = routeMapBounds(routeThrough([-3, 40.5], [-4, 40]));

    expect(ROUTE_MARGIN).toBe(0.1);
    expect(bounds).toEqual([
      [expect.closeTo(-4.1, 10), expect.closeTo(39.95, 10)],
      [expect.closeTo(-2.9, 10), expect.closeTo(40.55, 10)],
    ]);
  });

  it('gives a route of one point no margin', () => {
    expect(routeMapBounds(routeThrough([-3.7, 40.4]))).toEqual([
      [-3.7, 40.4],
      [-3.7, 40.4],
    ]);
  });

  it('keeps the area within the valid longitudes and latitudes', () => {
    expect(routeMapBounds(routeThrough([-179, -89], [179, 89]))).toEqual([
      [-180, -90],
      [180, 90],
    ]);
  });
});
