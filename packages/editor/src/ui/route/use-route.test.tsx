// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  type ControlPoint,
  controlPointId,
  err,
  geoPoint,
  type GeoPoint,
  ok,
} from '@roadbook-maker/core';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { RoutedPath } from '../../routing/routing-service';
import { FakeApiKeyStorage } from '../../test/fake-api-key-storage';
import { type FakeRouteRequest, FakeRoutingServices } from '../../test/fake-routing-services';
import { ApiKeyProvider } from '../api-key-context';
import { RoutingServiceProvider } from '../routing-service-context';
import { ROUTE_DEBOUNCE_MS, useRoute } from './use-route';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const A: ControlPoint = { id: controlPointId('a'), position: at(-3.7, 40.4) };
const B: ControlPoint = { id: controlPointId('b'), position: at(-3.6, 40.5) };
const C: ControlPoint = { id: controlPointId('c'), position: at(-3.5, 40.6) };

const PATH: RoutedPath = {
  coordinates: [A.position, at(-3.65, 40.45), B.position],
  controlPointIndices: [0, 2],
};

/**
 * Renders useRoute with `points`, a saved key (unless `key` is null) and fake routing
 * services. `rerender({ points })` gives it new points.
 */
function renderUseRoute(points: readonly ControlPoint[], key: string | null = 'the-key') {
  const routingServices = new FakeRoutingServices();
  const storage = new FakeApiKeyStorage(key === null ? {} : { openRouteService: key });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApiKeyProvider storage={storage}>
      <RoutingServiceProvider createService={routingServices.create}>
        {children}
      </RoutingServiceProvider>
    </ApiKeyProvider>
  );
  const rendered = renderHook(
    (props: { points: readonly ControlPoint[] }) => useRoute(props.points),
    { wrapper, initialProps: { points } },
  );
  return { ...rendered, routingServices };
}

/** Answers a request. It updates React state, so it goes inside act(). */
async function answer(
  request: FakeRouteRequest | undefined,
  result: Parameters<FakeRouteRequest['answer']>[0],
) {
  await act(async () => {
    request?.answer(result);
    // Let the promise's then() run before act() ends.
    await Promise.resolve();
  });
}

/** Moves the fake clock forward. Timers update React state, so it goes inside act(). */
function wait(milliseconds: number) {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
}

describe('useRoute', () => {
  // Fake timers, so the tests move the clock instead of waiting for the debounce.
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([{ points: [] }, { points: [A] }])(
    'is idle and asks nothing with $points.length points',
    ({ points }) => {
      const { result, routingServices } = renderUseRoute(points);

      expect(result.current).toEqual({ status: 'idle' });
      expect(routingServices.requests).toHaveLength(0);
    },
  );

  it('is idle and asks nothing without a saved key', () => {
    const { result, routingServices } = renderUseRoute([A, B], null);

    expect(result.current).toEqual({ status: 'idle' });
    expect(routingServices.requests).toHaveLength(0);
  });

  it('asks for the route through the points with the saved key, and is routing', () => {
    const { result, routingServices } = renderUseRoute([A, B, C]);

    expect(result.current).toEqual({ status: 'routing' });
    expect(routingServices.requests).toHaveLength(1);
    expect(routingServices.requests[0]).toMatchObject({
      providerId: 'openRouteService',
      apiKey: 'the-key',
      controlPoints: [A.position, B.position, C.position],
    });
  });

  it('gives the path when the route arrives', async () => {
    const { result, routingServices } = renderUseRoute([A, B]);

    await answer(routingServices.requests[0], ok(PATH));

    expect(result.current).toEqual({ status: 'routed', path: PATH });
  });

  it('gives the error when the route fails', async () => {
    const { result, routingServices } = renderUseRoute([A, B]);

    await answer(routingServices.requests[0], err({ kind: 'noRouteFound' }));

    expect(result.current).toEqual({ status: 'failed', error: { kind: 'noRouteFound' } });
  });

  it('routes the first points at once', () => {
    const { routingServices } = renderUseRoute([A, B]);

    expect(routingServices.requests).toHaveLength(1);
  });

  it('routes changed points once they have stayed the same for the debounce time', async () => {
    const { result, rerender, routingServices } = renderUseRoute([A, B]);
    await answer(routingServices.requests[0], ok(PATH));

    rerender({ points: [A, B, C] });
    wait(ROUTE_DEBOUNCE_MS - 1);

    // Still the old answer's points: waiting, so routing, and nothing asked yet.
    expect(result.current).toEqual({ status: 'routing' });
    expect(routingServices.requests).toHaveLength(1);

    wait(1);

    expect(result.current).toEqual({ status: 'routing' });
    expect(routingServices.requests).toHaveLength(2);
    expect(routingServices.requests[1]?.controlPoints).toEqual([
      A.position,
      B.position,
      C.position,
    ]);
  });

  it('routes quick changes once, with the last points', () => {
    const { rerender, routingServices } = renderUseRoute([A, B]);

    rerender({ points: [A, C] });
    wait(ROUTE_DEBOUNCE_MS / 2);
    rerender({ points: [B, C] });
    wait(ROUTE_DEBOUNCE_MS / 2);
    rerender({ points: [A, B, C] });
    wait(ROUTE_DEBOUNCE_MS);

    expect(routingServices.requests.map((request) => request.controlPoints)).toEqual([
      [A.position, B.position],
      [A.position, B.position, C.position],
    ]);
  });

  it('is idle at once when the points drop below two, without waiting', () => {
    const { result, rerender } = renderUseRoute([A, B]);

    rerender({ points: [A] });

    expect(result.current).toEqual({ status: 'idle' });
  });

  it('ignores the answer for points that changed before it arrived', async () => {
    const { result, rerender, routingServices } = renderUseRoute([A, B]);
    rerender({ points: [A, B, C] });
    wait(ROUTE_DEBOUNCE_MS);
    const [oldRequest, newRequest] = routingServices.requests;

    await answer(newRequest, ok(PATH));
    await answer(oldRequest, err({ kind: 'serviceError' }));

    expect(result.current).toEqual({ status: 'routed', path: PATH });
  });

  it('does not route again when it renders with the same points', () => {
    const points = [A, B];
    const { rerender, routingServices } = renderUseRoute(points);

    rerender({ points });

    expect(routingServices.requests).toHaveLength(1);
  });
});
