// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { useDebouncedValue } from '@mantine/hooks';
import { pendingSegments, type Route, type SegmentEnds } from '@roadbook-maker/core';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';

import {
  failuresToShow,
  type RecordedFailure,
  recordFailure,
  requestKey,
  type SegmentFailure,
  segmentKey,
  segmentsToRoute,
} from '../../application/segment-routing';
import type { RoutingProviderId } from '../../routing/routing-providers';
import type { RoutedPath } from '../../routing/routing-service';
import { useApiKey } from '../api-key-context';
import { useRoutingServiceFactory } from '../routing-service-context';

/** The provider that routes. It is the only one for now; choosing it comes later. */
const PROVIDER_ID: RoutingProviderId = 'openRouteService';

/**
 * How long the segments that need routing must stay the same before they are routed, in
 * milliseconds: quick clicks or changes cost one request per segment, not one each.
 */
export const ROUTE_DEBOUNCE_MS = 300;

/**
 * Routes the segments of `route` that need routing, with the saved API key, and reports
 * each routed path with `onRouted`; the caller gives it to the segment with
 * `setSegmentGeometry`, which ignores a line for a segment that changed in the meantime.
 *
 * Segments are routed once the segments that need routing have stayed the same for
 * {@link ROUTE_DEBOUNCE_MS}. Which ones are asked for, and which failures are shown, follow
 * the rules in `application/segment-routing.ts`; this hook keeps their state and makes the
 * requests.
 *
 * @param route - The route, as React state.
 * @param onRouted - Called with the ends of a segment and its routed path.
 * @returns The segments that need routing and failed, with the reason.
 */
export function useSegmentRouting(
  route: Route,
  onRouted: (ends: SegmentEnds, path: RoutedPath) => void,
): readonly SegmentFailure[] {
  const { key: apiKey } = useApiKey(PROVIDER_ID);
  const createService = useRoutingServiceFactory();
  const pending = useMemo(() => pendingSegments(route), [route]);
  // The segments that need routing, as they were ROUTE_DEBOUNCE_MS after their last change.
  const [settledPending] = useDebouncedValue(pending, ROUTE_DEBOUNCE_MS);
  // The requests waiting for an answer, as `apiKey|segmentKey`. A ref, not state: changing
  // it must not render again.
  const inFlight = useRef(new Set<string>());
  const [failures, setFailures] = useState<readonly RecordedFailure[]>([]);
  // An effect event, so a new onRouted on each render does not run the effect again.
  const reportRouted = useEffectEvent((ends: SegmentEnds, path: RoutedPath) => {
    onRouted(ends, path);
  });

  useEffect(() => {
    if (apiKey === null) return;
    for (const ends of segmentsToRoute(settledPending, apiKey, inFlight.current, failures)) {
      const request = requestKey(apiKey, ends);
      inFlight.current.add(request);
      void createService(PROVIDER_ID, apiKey)
        .route(ends.from.position, ends.to.position)
        .then((result) => {
          inFlight.current.delete(request);
          if (result.ok) {
            reportRouted(ends, result.value);
            return;
          }
          const failure = { ends, error: result.error, segmentKey: segmentKey(ends), apiKey };
          setFailures((current) => recordFailure(current, failure));
        });
    }
  }, [settledPending, apiKey, createService, failures]);

  return failuresToShow(failures, pending, apiKey);
}
