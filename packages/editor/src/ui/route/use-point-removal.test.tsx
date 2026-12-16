// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { type ControlPointId, geoPoint, type GeoPoint } from '@roadbook-maker/core';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { createRouteStore } from '../../state/route-store';
import { RouteStoreProvider } from '../../state/route-store-context';
import { usePointRemoval } from './use-point-removal';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

/**
 * Renders the hook on a store with a route of three control points, so the middle one has
 * no automatic waypoint, and returns the store and the middle point's id.
 */
function renderRemoval() {
  let next = 0;
  const store = createRouteStore({ newId: () => `id-${String(next++)}` });
  const { addControlPoint } = store.getState();
  addControlPoint(at(-3.7, 40.4));
  addControlPoint(at(-3.65, 40.45));
  addControlPoint(at(-3.6, 40.5));
  const middle = store.getState().route.controlPoints[1]?.id;
  if (middle === undefined) throw new Error('The route has no middle point');
  const onRemoved = vi.fn();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RouteStoreProvider store={store}>{children}</RouteStoreProvider>
  );
  const { result } = renderHook(() => usePointRemoval(onRemoved), { wrapper });
  return { result, store, middle, onRemoved };
}

/** The ids of the route's control points. */
function ids(store: ReturnType<typeof renderRemoval>['store']): ControlPointId[] {
  return store.getState().route.controlPoints.map((point) => point.id);
}

describe('usePointRemoval', () => {
  it('removes a point that loses nothing at once, without asking', () => {
    const { result, store, middle, onRemoved } = renderRemoval();

    act(() => {
      result.current.removeOrAsk({ control: middle, offset: 0 });
    });

    expect(ids(store)).not.toContain(middle);
    expect(result.current.dialog.opened).toBe(false);
    expect(onRemoved).toHaveBeenCalledOnce();
  });

  it('asks before removing a waypoint the user made, naming it', () => {
    const { result, store, middle, onRemoved } = renderRemoval();
    act(() => {
      store.getState().setWaypoint({ control: middle, offset: 0 });
    });

    act(() => {
      result.current.removeOrAsk({ control: middle, offset: 0 });
    });

    expect(ids(store)).toContain(middle);
    expect(result.current.dialog.opened).toBe(true);
    expect(result.current.dialog.losses).toEqual({ waypoint: true, edits: false });
    expect(onRemoved).not.toHaveBeenCalled();
  });

  it('removes the point when the user confirms', () => {
    const { result, store, middle, onRemoved } = renderRemoval();
    act(() => {
      store.getState().setWaypoint({ control: middle, offset: 0 });
    });
    act(() => {
      result.current.removeOrAsk({ control: middle, offset: 0 });
    });

    act(() => {
      result.current.dialog.onConfirm();
    });

    expect(ids(store)).not.toContain(middle);
    expect(result.current.dialog.opened).toBe(false);
    expect(onRemoved).toHaveBeenCalledOnce();
  });

  it('keeps the point when the user cancels', () => {
    const { result, store, middle, onRemoved } = renderRemoval();
    act(() => {
      store.getState().setWaypoint({ control: middle, offset: 0 });
    });
    act(() => {
      result.current.removeOrAsk({ control: middle, offset: 0 });
    });

    act(() => {
      result.current.dialog.onCancel();
    });

    expect(ids(store)).toContain(middle);
    expect(result.current.dialog.opened).toBe(false);
    expect(onRemoved).not.toHaveBeenCalled();
  });
});
