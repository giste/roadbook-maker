// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  addControlPoint,
  type ControlPoint,
  controlPointId,
  EMPTY_ROUTE,
  geoPoint,
  type GeoPoint,
  moveRoutePoint,
  pendingSegments,
  type Route,
  type RoutePointRef,
  setSegmentGeometry,
} from '@roadbook-maker/core';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useRouteSelection } from './use-route-selection';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const A: ControlPoint = { id: controlPointId('a'), position: at(-3.7, 40.4) };
const B: ControlPoint = { id: controlPointId('b'), position: at(-3.6, 40.5) };
const MIDDLE = at(-3.65, 40.45);
const ELSEWHERE = at(-3.66, 40.44);
const A_POINT = { at: { control: A.id, offset: 0 }, position: A.position };
const MIDDLE_REF: RoutePointRef = { control: A.id, offset: 1 };
const MIDDLE_POINT = { at: MIDDLE_REF, position: MIDDLE };

/** A route from A to B, routed through MIDDLE. */
function routedRoute(): Route {
  const route = addControlPoint(addControlPoint(EMPTY_ROUTE, A), B);
  const [ends] = pendingSegments(route);
  if (ends === undefined) throw new Error('The route has no segment');
  return setSegmentGeometry(route, ends, [A.position, MIDDLE, B.position]);
}

/** Renders the hook on `route`; `rerender` gives it another route. */
function renderSelection(route = routedRoute()) {
  return renderHook((current: Route) => useRouteSelection(current), { initialProps: route });
}

describe('useRouteSelection', () => {
  it('starts with nothing selected', () => {
    const { result } = renderSelection();

    expect(result.current.selection).toBeNull();
    expect(result.current.selectedAt).toBeUndefined();
    expect(result.current.selectedMarkerId).toBeUndefined();
    expect(result.current.selectedPointId).toBeUndefined();
  });

  it('draws a selected control point as the selected marker', () => {
    const { result } = renderSelection();

    act(() => {
      result.current.select(A_POINT);
    });

    expect(result.current.selectedAt).toEqual(A_POINT.at);
    expect(result.current.selectedMarkerId).toBe('a');
    expect(result.current.selectedPointId).toBeUndefined();
  });

  it('draws a selected calculated point as the selected map point', () => {
    const { result } = renderSelection();

    act(() => {
      result.current.select(MIDDLE_POINT);
    });

    expect(result.current.selectedPointId).toBe('a:1');
    expect(result.current.selectedMarkerId).toBeUndefined();
  });

  it('toggles a point: selects it, then selects nothing', () => {
    const { result } = renderSelection();

    act(() => {
      result.current.toggleSelection(MIDDLE_POINT);
    });
    expect(result.current.selectedAt).toEqual(MIDDLE_REF);

    act(() => {
      result.current.toggleSelection(MIDDLE_POINT);
    });
    expect(result.current.selection).toBeNull();
  });

  it('keeps the same selection when the point already selected is selected again', () => {
    const { result } = renderSelection();
    act(() => {
      result.current.select(A_POINT);
    });
    const first = result.current.selection;

    act(() => {
      result.current.select({ ...A_POINT });
    });
    expect(result.current.selection).toBe(first);

    act(() => {
      result.current.select(MIDDLE_POINT);
    });
    expect(result.current.selection).toBe(MIDDLE_POINT);
  });

  it('clears the selection', () => {
    const { result } = renderSelection();
    act(() => {
      result.current.select(A_POINT);
    });

    act(() => {
      result.current.clearSelection();
    });

    expect(result.current.selection).toBeNull();
  });

  it('follows a selected point that moved', () => {
    const { result, rerender } = renderSelection();
    act(() => {
      result.current.select(MIDDLE_POINT);
    });

    act(() => {
      result.current.followMovedPoint(MIDDLE_REF, MIDDLE, ELSEWHERE);
    });
    rerender(moveRoutePoint(routedRoute(), MIDDLE_REF, ELSEWHERE));

    expect(result.current.selection).toEqual({ at: MIDDLE_REF, position: ELSEWHERE });
    expect(result.current.selectedPointId).toBe('a:1');
  });

  it('does not select a point that moved when it was not selected', () => {
    const { result } = renderSelection();
    act(() => {
      result.current.select(A_POINT);
    });

    act(() => {
      result.current.followMovedPoint(MIDDLE_REF, MIDDLE, ELSEWHERE);
    });

    expect(result.current.selection).toEqual(A_POINT);
  });

  it('draws nothing as selected once the selected calculated point is gone', () => {
    const { result, rerender } = renderSelection();
    act(() => {
      result.current.select(MIDDLE_POINT);
    });

    // Another point is now at that offset: the selection does not jump to it.
    rerender(moveRoutePoint(routedRoute(), MIDDLE_REF, ELSEWHERE));

    expect(result.current.selection).toEqual(MIDDLE_POINT);
    expect(result.current.selectedAt).toBeUndefined();
    expect(result.current.selectedPointId).toBeUndefined();
  });
});
