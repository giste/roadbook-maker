// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { useDebouncedValue } from '@mantine/hooks';
import {
  type ControlPoint,
  type GeoPoint,
  pendingSegments,
  type Route,
  type SegmentEnds,
} from '@roadbook-maker/core';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';

import type { RoutingProviderId } from '../../routing/routing-providers';
import type { RoutingError } from '../../routing/routing-service';
import { useApiKey } from '../api-key-context';
import { useRoutingServiceFactory } from '../routing-service-context';

/** The provider that routes. It is the only one for now; choosing it comes later. */
const PROVIDER_ID: RoutingProviderId = 'openRouteService';

/**
 * How long the segments that need routing must stay the same before they are routed, in
 * milliseconds: quick clicks or changes cost one request per segment, not one each.
 */
export const ROUTE_DEBOUNCE_MS = 300;

/** A segment that could not be routed, and why. */
export interface SegmentFailure {
  readonly ends: SegmentEnds;
  readonly error: RoutingError;
}

/** A failure, with what identifies the request that failed. */
interface Failure extends SegmentFailure {
  readonly segmentKey: string;
  readonly apiKey: string;
}

/** Identifies a segment by both ends' id and position: a moved point is another segment. */
function segmentKey({ from, to }: SegmentEnds): string {
  const end = (point: ControlPoint) =>
    `${point.id}@${String(point.position.lon)},${String(point.position.lat)}`;
  return `${end(from)}>${end(to)}`;
}

/**
 * Routes the segments of `route` that need routing, with the saved API key, and reports
 * each line with `onRouted`; the caller gives it to the segment with `setSegmentGeometry`,
 * which ignores a line for a segment that changed in the meantime.
 *
 * Segments are routed once the segments that need routing have stayed the same for
 * {@link ROUTE_DEBOUNCE_MS}. A segment is never asked for twice at the same time. A segment
 * that fails is not asked for again until it changes (one of its points moves) or the key
 * changes, so failures do not use up the quota.
 *
 * @param route - The route, as React state.
 * @param onRouted - Called with the ends of a segment and its line.
 * @returns The segments that need routing and failed, with the reason.
 */
export function useSegmentRouting(
  route: Route,
  onRouted: (ends: SegmentEnds, geometry: readonly GeoPoint[]) => void,
): readonly SegmentFailure[] {
  const { key: apiKey } = useApiKey(PROVIDER_ID);
  const createService = useRoutingServiceFactory();
  const pending = useMemo(() => pendingSegments(route), [route]);
  // The segments that need routing, as they were ROUTE_DEBOUNCE_MS after their last change.
  const [settledPending] = useDebouncedValue(pending, ROUTE_DEBOUNCE_MS);
  // The requests waiting for an answer, as `apiKey|segmentKey`. A ref, not state: changing
  // it must not render again.
  const inFlight = useRef(new Set<string>());
  const [failures, setFailures] = useState<readonly Failure[]>([]);
  // An effect event, so a new onRouted on each render does not run the effect again.
  const reportRouted = useEffectEvent((ends: SegmentEnds, geometry: readonly GeoPoint[]) => {
    onRouted(ends, geometry);
  });

  useEffect(() => {
    if (apiKey === null) return;
    const failed = new Set(
      failures.filter((failure) => failure.apiKey === apiKey).map((f) => f.segmentKey),
    );
    for (const ends of settledPending) {
      const key = segmentKey(ends);
      const requestKey = `${apiKey}|${key}`;
      if (inFlight.current.has(requestKey) || failed.has(key)) continue;

      inFlight.current.add(requestKey);
      void createService(PROVIDER_ID, apiKey)
        .route(ends.from.position, ends.to.position)
        .then((result) => {
          inFlight.current.delete(requestKey);
          if (result.ok) {
            reportRouted(ends, result.value.coordinates);
            return;
          }
          const failure = { ends, error: result.error, segmentKey: key, apiKey };
          setFailures((current) => [...current.filter((f) => f.segmentKey !== key), failure]);
        });
    }
  }, [settledPending, apiKey, createService, failures]);

  // Only the failures of segments that still need routing, with the current key.
  const pendingKeys = new Set(pending.map(segmentKey));
  return failures
    .filter((failure) => failure.apiKey === apiKey && pendingKeys.has(failure.segmentKey))
    .map(({ ends, error }) => ({ ends, error }));
}
