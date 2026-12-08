// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { ControlPoint, Result } from '@roadbook-maker/core';
import { useEffect, useState } from 'react';

import type { ControlPoints, RoutedPath, RoutingError } from '../../routing/routing-service';
import { useApiKey } from '../api-key-context';
import { useRoutingServiceFactory } from '../routing-service-context';

/** The provider that routes. It is the only one for now; choosing it comes later. */
const PROVIDER_ID = 'openRouteService';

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
 * points or the key change. Only the answer for the current points is shown: an answer
 * that arrives after the points changed is ignored.
 *
 * @param controlPoints - The control points, in order. Give the same array while they do
 *   not change (for example, React state), or every render routes again.
 * @returns The state of the route of these points.
 */
export function useRoute(controlPoints: readonly ControlPoint[]): RouteState {
  const { key: apiKey } = useApiKey(PROVIDER_ID);
  const createService = useRoutingServiceFactory();
  const [answer, setAnswer] = useState<Answer | null>(null);

  useEffect(() => {
    const routable = toRoutable(controlPoints);
    if (routable === null || apiKey === null) return;
    // Set to false by the cleanup, when the points or the key change before the answer.
    let current = true;
    void createService(PROVIDER_ID, apiKey)
      .route(routable)
      .then((result) => {
        if (current) setAnswer({ controlPoints, apiKey, result });
      });
    return () => {
      current = false;
    };
  }, [controlPoints, apiKey, createService]);

  // The state is derived here, while rendering, from the inputs and the last answer, so the
  // effect only sets state when an answer arrives.
  if (toRoutable(controlPoints) === null || apiKey === null) return { status: 'idle' };
  if (answer?.controlPoints !== controlPoints || answer.apiKey !== apiKey) {
    return { status: 'routing' };
  }
  return answer.result.ok
    ? { status: 'routed', path: answer.result.value }
    : { status: 'failed', error: answer.result.error };
}
