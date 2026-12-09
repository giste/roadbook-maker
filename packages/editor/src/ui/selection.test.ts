// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  addControlPoint,
  type ControlPoint,
  controlPointId,
  EMPTY_ROUTE,
  geoPoint,
  type GeoPoint,
  moveControlPoint,
  pendingSegments,
  type Route,
  setSegmentGeometry,
} from '@roadbook-maker/core';
import { describe, expect, it } from 'vitest';

import { routePointMapId, type Selection, selectedRoutePoint } from './selection';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const A: ControlPoint = { id: controlPointId('a'), position: at(-3.7, 40.4) };
const B: ControlPoint = { id: controlPointId('b'), position: at(-3.6, 40.5) };
const MIDDLE = at(-3.65, 40.45);

/** A route from A to B, routed through MIDDLE. */
function routedRoute(): Route {
  const route = addControlPoint(addControlPoint(EMPTY_ROUTE, A), B);
  const [ends] = pendingSegments(route);
  if (ends === undefined) throw new Error('The route has no segment');
  return setSegmentGeometry(route, ends, [A.position, MIDDLE, B.position]);
}

/** The selection of the point at index 1 of segment 0, which was at `position`. */
function selectionAt(position: GeoPoint): Selection {
  return { kind: 'routePoint', segment: 0, index: 1, position };
}

describe('routePointMapId', () => {
  it('joins the segment and the index', () => {
    expect(routePointMapId(2, 15)).toBe('2:15');
  });
});

describe('selectedRoutePoint', () => {
  it('finds the selected point while it is where it was', () => {
    expect(selectedRoutePoint(routedRoute(), selectionAt(MIDDLE))).toEqual({ position: MIDDLE });
  });

  it('finds nothing when another point is there now', () => {
    expect(selectedRoutePoint(routedRoute(), selectionAt(at(0, 0)))).toBeUndefined();
  });

  it('finds nothing when its segment needs routing again', () => {
    const route = moveControlPoint(routedRoute(), B.id, at(-3.5, 40.6));

    expect(selectedRoutePoint(route, selectionAt(MIDDLE))).toBeUndefined();
  });

  it('finds nothing when its segment no longer exists', () => {
    const selection: Selection = { kind: 'routePoint', segment: 3, index: 1, position: MIDDLE };

    expect(selectedRoutePoint(routedRoute(), selection)).toBeUndefined();
  });

  it('finds nothing when a control point or nothing is selected', () => {
    expect(selectedRoutePoint(routedRoute(), { kind: 'controlPoint', id: A.id })).toBeUndefined();
    expect(selectedRoutePoint(routedRoute(), null)).toBeUndefined();
  });
});
