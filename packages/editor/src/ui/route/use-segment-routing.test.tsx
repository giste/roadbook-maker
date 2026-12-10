// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  addControlPoint,
  type ControlPoint,
  controlPointId,
  EMPTY_ROUTE,
  err,
  type GeoPoint,
  geoPoint,
  moveControlPoint,
  ok,
  type Route,
} from '@roadbook-maker/core';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { RoutedPath, RoutingError } from '../../routing/routing-service';
import { FakeApiKeyStorage } from '../../test/fake-api-key-storage';
import { type FakeRouteRequest, FakeRoutingServices } from '../../test/fake-routing-services';
import { ApiKeyProvider } from '../api-key-context';
import { RoutingServiceProvider } from '../routing-service-context';
import { ROUTE_DEBOUNCE_MS, useSegmentRouting } from './use-segment-routing';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const A: ControlPoint = { id: controlPointId('a'), position: at(-3.7, 40.4) };
const B: ControlPoint = { id: controlPointId('b'), position: at(-3.6, 40.5) };
const C: ControlPoint = { id: controlPointId('c'), position: at(-3.5, 40.6) };

/** A route through `points`, with every segment needing routing. */
function routeThrough(...points: ControlPoint[]): Route {
  return points.reduce(addControlPoint, EMPTY_ROUTE);
}

const LINE: readonly GeoPoint[] = [A.position, at(-3.65, 40.45), B.position];

/**
 * Renders the hook with `route`, a saved key (unless `key` is null) and fake routing
 * services. `rerender({ route })` gives it another route.
 */
function renderRouting(route: Route, key: string | null = 'the-key') {
  const routingServices = new FakeRoutingServices();
  const storage = new FakeApiKeyStorage(key === null ? {} : { openRouteService: key });
  const onRouted = vi.fn();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApiKeyProvider storage={storage}>
      <RoutingServiceProvider createService={routingServices.create}>
        {children}
      </RoutingServiceProvider>
    </ApiKeyProvider>
  );
  const rendered = renderHook(
    (props: { route: Route }) => useSegmentRouting(props.route, onRouted),
    { wrapper, initialProps: { route } },
  );
  return { ...rendered, routingServices, onRouted };
}

/** Moves the fake clock forward. Timers update React state, so it goes inside act(). */
function wait(milliseconds: number) {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

/** Answers a request, and lets its then() run, inside act(). */
async function answer(
  request: FakeRouteRequest | undefined,
  result: ReturnType<typeof ok<RoutedPath>> | ReturnType<typeof err<RoutingError>>,
) {
  await act(async () => {
    request?.answer(result);
    await Promise.resolve();
  });
}

/** The two ends of each request, as [from, to]. */
const requestedEnds = (services: FakeRoutingServices) =>
  services.requests.map((request) => [request.from, request.to]);

describe('useSegmentRouting', () => {
  // Fake timers, so the tests move the clock instead of waiting for the debounce.
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('routes every segment that needs routing, with the saved key', () => {
    const { routingServices } = renderRouting(routeThrough(A, B, C));

    expect(requestedEnds(routingServices)).toEqual([
      [A.position, B.position],
      [B.position, C.position],
    ]);
    expect(routingServices.requests[0]).toMatchObject({
      providerId: 'openRouteService',
      apiKey: 'the-key',
    });
  });

  it('routes nothing without a saved key', () => {
    const { routingServices } = renderRouting(routeThrough(A, B), null);

    expect(routingServices.requests).toHaveLength(0);
  });

  it('reports the routed path of a segment', async () => {
    const { routingServices, onRouted } = renderRouting(routeThrough(A, B));
    const path = { coordinates: LINE, suggestedWaypoints: [1] };

    await answer(routingServices.requests[0], ok(path));

    expect(onRouted).toHaveBeenCalledWith({ from: A, to: B }, path);
  });

  it('routes a change once the segments have stayed the same for the debounce time', () => {
    const { rerender, routingServices } = renderRouting(routeThrough(A));

    rerender({ route: routeThrough(A, B) });
    wait(ROUTE_DEBOUNCE_MS - 1);
    expect(routingServices.requests).toHaveLength(0);

    wait(1);
    expect(requestedEnds(routingServices)).toEqual([[A.position, B.position]]);
  });

  it('routes quick changes once, with the last positions', () => {
    const route = routeThrough(A, B);
    const { rerender, routingServices } = renderRouting(routeThrough(A));

    rerender({ route: moveControlPoint(route, B.id, at(1, 1)) });
    wait(ROUTE_DEBOUNCE_MS / 2);
    rerender({ route: moveControlPoint(route, B.id, at(2, 2)) });
    wait(ROUTE_DEBOUNCE_MS);

    expect(requestedEnds(routingServices)).toEqual([[A.position, at(2, 2)]]);
  });

  it('does not ask again for a segment whose answer has not arrived', () => {
    const route = routeThrough(A, B, C);
    const { rerender, routingServices } = renderRouting(route);

    // Another route with the same pending segments, as after an unrelated change.
    rerender({ route: { ...route } });
    wait(ROUTE_DEBOUNCE_MS);

    expect(routingServices.requests).toHaveLength(2);
  });

  it('returns the failure of a segment and does not ask for it again', async () => {
    const route = routeThrough(A, B);
    const { result, rerender, routingServices } = renderRouting(route);

    await answer(routingServices.requests[0], err({ kind: 'noRouteFound' }));
    rerender({ route: { ...route } });
    wait(ROUTE_DEBOUNCE_MS);

    expect(result.current).toEqual([{ ends: { from: A, to: B }, error: { kind: 'noRouteFound' } }]);
    expect(routingServices.requests).toHaveLength(1);
  });

  it('asks again for a failed segment once one of its points moves', async () => {
    const route = routeThrough(A, B);
    const { result, rerender, routingServices } = renderRouting(route);
    await answer(routingServices.requests[0], err({ kind: 'network' }));

    rerender({ route: moveControlPoint(route, B.id, at(1, 1)) });
    wait(ROUTE_DEBOUNCE_MS);

    expect(requestedEnds(routingServices)).toEqual([
      [A.position, B.position],
      [A.position, at(1, 1)],
    ]);
    // The failure was for the old position, so it is no longer shown.
    expect(result.current).toEqual([]);
  });
});
