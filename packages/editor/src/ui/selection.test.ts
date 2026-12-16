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
  type RoutePointRef,
  setSegmentGeometry,
} from '@roadbook-maker/core';
import { describe, expect, it } from 'vitest';

import { isSelected, routePointMapId, type Selection, selectedPoint } from './selection';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const A: ControlPoint = { id: controlPointId('a'), position: at(-3.7, 40.4) };
const B: ControlPoint = { id: controlPointId('b'), position: at(-3.6, 40.5) };
const MIDDLE = at(-3.65, 40.45);
/** The calculated point at index 1 of segment 0. */
const MIDDLE_REF: RoutePointRef = { control: A.id, offset: 1 };
const A_REF: RoutePointRef = { control: A.id, offset: 0 };

/** A route from A to B, routed through MIDDLE. */
function routedRoute(): Route {
  const route = addControlPoint(addControlPoint(EMPTY_ROUTE, A), B);
  const [ends] = pendingSegments(route);
  if (ends === undefined) throw new Error('The route has no segment');
  return setSegmentGeometry(route, ends, [A.position, MIDDLE, B.position]);
}

/** The selection of the calculated point MIDDLE_REF, which was at `position`. */
function selectionAt(position: GeoPoint): Selection {
  return { at: MIDDLE_REF, position };
}

describe('routePointMapId', () => {
  it('joins the control point id and the offset', () => {
    expect(routePointMapId({ control: A.id, offset: 15 })).toBe('a:15');
  });
});

describe('isSelected', () => {
  it('is true for the selected control point, wherever it is now', () => {
    const selection: Selection = { at: A_REF, position: A.position };

    expect(isSelected(selection, A_REF, at(0, 0))).toBe(true);
    expect(isSelected(selection, { control: B.id, offset: 0 }, A.position)).toBe(false);
  });

  it('is true for the selected calculated point only at the position it was selected at', () => {
    expect(isSelected(selectionAt(MIDDLE), MIDDLE_REF, MIDDLE)).toBe(true);
    expect(isSelected(selectionAt(MIDDLE), MIDDLE_REF, at(0, 0))).toBe(false);
    expect(isSelected(selectionAt(MIDDLE), { ...MIDDLE_REF, offset: 2 }, MIDDLE)).toBe(false);
  });

  it('is false with nothing selected, or another kind of point', () => {
    expect(isSelected(null, A_REF, A.position)).toBe(false);
    expect(isSelected(selectionAt(MIDDLE), A_REF, MIDDLE)).toBe(false);
  });
});

describe('selectedPoint', () => {
  it('finds the selected calculated point while it is where it was', () => {
    expect(selectedPoint(routedRoute(), selectionAt(MIDDLE))).toEqual({ position: MIDDLE });
  });

  it('finds the selected control point', () => {
    expect(selectedPoint(routedRoute(), { at: A_REF, position: A.position })).toBe(A);
  });

  it('finds nothing when another point is there now', () => {
    expect(selectedPoint(routedRoute(), selectionAt(at(0, 0)))).toBeUndefined();
  });

  it('finds nothing when its segment needs routing again', () => {
    const route = moveControlPoint(routedRoute(), B.id, at(-3.5, 40.6));

    expect(selectedPoint(route, selectionAt(MIDDLE))).toBeUndefined();
  });

  it('finds nothing when its point no longer exists, or nothing is selected', () => {
    const gone: Selection = {
      at: { control: controlPointId('none'), offset: 1 },
      position: MIDDLE,
    };

    expect(selectedPoint(routedRoute(), gone)).toBeUndefined();
    expect(selectedPoint(routedRoute(), null)).toBeUndefined();
  });
});
