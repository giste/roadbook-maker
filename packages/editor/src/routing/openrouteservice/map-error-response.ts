// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { RoutingError } from '../routing-service';
import { isRecord } from './is-record';

/** OpenRouteService error codes that mean there is no road between the points. */
const NO_ROUTE_CODES: readonly number[] = [
  2009, // Route not found.
  2010, // Point not found: more than 350 m from any road.
];

/** The code and message of an error body, whichever of its two shapes it has. */
interface ErrorDetails {
  readonly code: number | null;
  readonly message: string;
}

/**
 * Reads an OpenRouteService error body. It comes in two shapes:
 * `{ error: "message" }` (from the API gateway, for key and quota errors) and
 * `{ error: { code, message } }` (from the routing engine). Anything else gives no details.
 */
function readErrorDetails(body: unknown): ErrorDetails {
  if (!isRecord(body)) return { code: null, message: '' };
  const { error } = body;
  if (typeof error === 'string') return { code: null, message: error };
  if (!isRecord(error)) return { code: null, message: '' };
  return {
    code: typeof error.code === 'number' ? error.code : null,
    message: typeof error.message === 'string' ? error.message : '',
  };
}

/**
 * Turns a failed OpenRouteService response into a {@link RoutingError}.
 *
 * @param status - The HTTP status of the response, not in the 2xx range.
 * @param body - The parsed JSON body, of unknown shape, or `null` if it was not JSON.
 * @returns Why the route could not be computed.
 */
export function mapErrorResponse(status: number, body: unknown): RoutingError {
  const { code, message } = readErrorDetails(body);

  // A missing key gives 401. A wrong key and the daily quota both give 403: only the
  // message tells them apart. The per-minute limit gives 429.
  if (status === 401) return { kind: 'invalidKey' };
  if (status === 403) {
    return message.toLowerCase().includes('quota')
      ? { kind: 'quotaExceeded' }
      : { kind: 'invalidKey' };
  }
  if (status === 429) return { kind: 'quotaExceeded' };

  if (code !== null && NO_ROUTE_CODES.includes(code)) return { kind: 'noRouteFound' };
  return { kind: 'serviceError' };
}
