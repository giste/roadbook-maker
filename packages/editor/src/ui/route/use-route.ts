// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { ControlPoint, Result } from '@roadbook-maker/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useEffect, useState } from 'react';

import type { ControlPoints, RoutedPath, RoutingError } from '../../routing/routing-service';
import { useApiKey } from '../api-key-context';
import { useRoutingServiceFactory } from '../routing-service-context';

/** The provider that routes. It is the only one for now; choosing it comes later. */
const PROVIDER_ID = 'openRouteService';

/**
 * How long the points must stay the same before routing, in milliseconds: quick clicks
 * or changes cost one request, not one each.
 */
export const ROUTE_DEBOUNCE_MS = 300;

/** The state of the route through the control points. */
export type RouteState =
  /** Fewer than two control points, or no API key: nothing to route. */
  | { readonly status: 'idle' }
  /** The route of the current points is being computed. */
  | { readonly status: 'routing' }
  /** The route of the current points. */
  | { readonly status: 'routed'; readonly path: RoutedPath }
  /** Why the route of the current points could not be computed. */
  | { readonly status: 'failed'; readonly error: RoutingError };

/** The last answer of the service, with the points and key it was asked for. */
interface Answer {
  readonly controlPoints: readonly ControlPoint[];
  readonly apiKey: string;
  readonly result: Result<RoutedPath, RoutingError>;
}

/** The positions of the points, if there are at least two, as the routing service takes them. */
function toRoutable(points: readonly ControlPoint[]): ControlPoints | null {
  const [first, second, ...rest] = points.map((point) => point.position);
  // Checking both narrows them from `GeoPoint | undefined` to `GeoPoint`.
  if (first === undefined || second === undefined) return null;
  return [first, second, ...rest];
}

/**
 * Routes through the control points with the saved API key, and routes again whenever the
 * points or the key change. A change of the points is routed once they have stayed the same
 * for {@link ROUTE_DEBOUNCE_MS}; until then the state is `routing`. Only the answer for the
 * current points is shown: an answer that arrives after the points changed is ignored.
 *
 * @param controlPoints - The control points, in order. Give the same array while they do
 *   not change (for example, React state), or every render routes again.
 * @returns The state of the route of these points.
 */
export function useRoute(controlPoints: readonly ControlPoint[]): RouteState {
  const { key: apiKey } = useApiKey(PROVIDER_ID);
  const createService = useRoutingServiceFactory();
  const [answer, setAnswer] = useState<Answer | null>(null);
  // The points as they were ROUTE_DEBOUNCE_MS after their last change. The first value is
  // used at once.
  const [settledPoints] = useDebouncedValue(controlPoints, ROUTE_DEBOUNCE_MS);

  useEffect(() => {
    const routable = toRoutable(settledPoints);
    if (routable === null || apiKey === null) return;
    // Set to false by the cleanup, when the points or the key change before the answer.
    let current = true;
    void createService(PROVIDER_ID, apiKey)
      .route(routable)
      .then((result) => {
        if (current) setAnswer({ controlPoints: settledPoints, apiKey, result });
      });
    return () => {
      current = false;
    };
  }, [settledPoints, apiKey, createService]);

  // The state is derived here, while rendering, from the inputs and the last answer, so the
  // effect only sets state when an answer arrives. While the points settle, the last answer
  // is for older points, so the state is `routing`.
  if (toRoutable(controlPoints) === null || apiKey === null) return { status: 'idle' };
  if (answer?.controlPoints !== controlPoints || answer.apiKey !== apiKey) {
    return { status: 'routing' };
  }
  return answer.result.ok
    ? { status: 'routed', path: answer.result.value }
    : { status: 'failed', error: answer.result.error };
}
