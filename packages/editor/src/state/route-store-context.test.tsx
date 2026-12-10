// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { act, render, renderHook, screen } from '@testing-library/react';
import { geoPoint } from '@roadbook-maker/core';
import { describe, expect, it } from 'vitest';

import { createRouteStore } from './route-store';
import { RouteStoreProvider, useRouteStore } from './route-store-context';

/** Shows how many control points the route of the store has. */
function PointCount() {
  const count = useRouteStore((state) => state.route.controlPoints.length);
  return <p>{count} points</p>;
}

describe('useRouteStore', () => {
  it('reads the store of the provider, and renders again when it changes', () => {
    const store = createRouteStore({ newId: () => crypto.randomUUID() });
    render(
      <RouteStoreProvider store={store}>
        <PointCount />
      </RouteStoreProvider>,
    );
    expect(screen.getByText('0 points')).toBeInTheDocument();

    const position = geoPoint({ lon: -3.7, lat: 40.4 });
    if (!position.ok) throw new Error('Invalid test point');
    act(() => {
      store.getState().addControlPoint(position.value);
    });

    expect(screen.getByText('1 points')).toBeInTheDocument();
  });

  it('throws when there is no RouteStoreProvider', () => {
    expect(() => renderHook(() => useRouteStore((state) => state.route))).toThrow(
      'useRouteStore() must be used inside a RouteStoreProvider',
    );
  });
});
