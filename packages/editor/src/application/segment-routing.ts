// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

// The rules of routing a route's segments (AGENTS.md §4, application): which segments to
// ask the router for, and which failures still count. Plain functions with no React, so the
// rules are tested on their own; `useSegmentRouting` keeps the state and runs the requests.

import type { ControlPoint, SegmentEnds } from '@roadbook-maker/core';

import type { RoutingError } from '../routing/routing-service';

/** A segment that could not be routed, and why. */
export interface SegmentFailure {
  readonly ends: SegmentEnds;
  readonly error: RoutingError;
}

/** A failure, with the request that failed: the segment and the API key it was asked with. */
export interface RecordedFailure extends SegmentFailure {
  readonly segmentKey: string;
  readonly apiKey: string;
}

/**
 * Identifies a segment by both ends' id and position: a moved point is another segment.
 *
 * @param ends - The segment's two control points.
 * @returns A text that is the same for the same ends at the same positions.
 */
export function segmentKey({ from, to }: SegmentEnds): string {
  const end = (point: ControlPoint) =>
    `${point.id}@${String(point.position.lon)},${String(point.position.lat)}`;
  return `${end(from)}>${end(to)}`;
}

/**
 * Identifies a request: the same segment asked with another API key is another request.
 *
 * @param apiKey - The key the request is made with.
 * @param ends - The segment.
 * @returns `apiKey|segmentKey`.
 */
export function requestKey(apiKey: string, ends: SegmentEnds): string {
  return `${apiKey}|${segmentKey(ends)}`;
}

/**
 * Chooses the segments to ask the router for now. A segment is never asked for twice at the
 * same time, and one that failed with this key is not asked for again until it changes (one
 * of its points moves) or the key changes, so failures do not use up the quota.
 *
 * @param pending - The segments that need routing.
 * @param apiKey - The key the requests would be made with.
 * @param inFlight - The requests waiting for an answer, by {@link requestKey}.
 * @param failures - The failures recorded so far.
 * @returns The segments of `pending` to ask for, in route order.
 */
export function segmentsToRoute(
  pending: readonly SegmentEnds[],
  apiKey: string,
  inFlight: ReadonlySet<string>,
  failures: readonly RecordedFailure[],
): SegmentEnds[] {
  const failed = new Set(
    failures.filter((failure) => failure.apiKey === apiKey).map((f) => f.segmentKey),
  );
  return pending.filter(
    (ends) => !inFlight.has(requestKey(apiKey, ends)) && !failed.has(segmentKey(ends)),
  );
}

/**
 * Adds a failure, in place of an older one of the same segment.
 *
 * @param failures - The failures recorded so far.
 * @param failure - The new failure.
 * @returns A new list; `failures` is not changed.
 */
export function recordFailure(
  failures: readonly RecordedFailure[],
  failure: RecordedFailure,
): RecordedFailure[] {
  return [...failures.filter((f) => f.segmentKey !== failure.segmentKey), failure];
}

/**
 * Chooses the failures to show: those of segments that still need routing, asked with the
 * current key. A segment that was routed, removed or moved since, or a new key, hides them.
 *
 * @param failures - The failures recorded so far.
 * @param pending - The segments that need routing now.
 * @param apiKey - The current key, or `null` when there is none.
 * @returns The failures, without what identifies their request.
 */
export function failuresToShow(
  failures: readonly RecordedFailure[],
  pending: readonly SegmentEnds[],
  apiKey: string | null,
): SegmentFailure[] {
  const pendingKeys = new Set(pending.map(segmentKey));
  return failures
    .filter((failure) => failure.apiKey === apiKey && pendingKeys.has(failure.segmentKey))
    .map(({ ends, error }) => ({ ends, error }));
}
