// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { GeoPoint, Result } from '@roadbook-maker/core';

/** A route that follows roads from one point to another, as a routing service returns it. */
export interface RoutedPath {
  /**
   * The points of the line, from the start to the end, as the service placed them on the
   * roads. The adapter builds each one with `geoPoint`, so a response with an invalid
   * coordinate is a `serviceError`.
   */
  readonly coordinates: readonly GeoPoint[];
  /**
   * Where the service suggests a waypoint, such as at a turn: indexes into
   * {@link coordinates}, in route order. Empty if it suggests none. The adapter decides which
   * of the service's instructions deserve one.
   */
  readonly suggestedWaypoints: readonly number[];
}

/** Why a route could not be computed. The UI maps each `kind` to a text for the user. */
export type RoutingError =
  /** The service could not be reached, for example because the device is offline. */
  | { readonly kind: 'network' }
  /** The service rejected the API key, or no key was given. */
  | { readonly kind: 'invalidKey' }
  /** The key's request limit (per minute or per day) has been reached. */
  | { readonly kind: 'quotaExceeded' }
  /** There is no road between the points, for example a point far from any road. */
  | { readonly kind: 'noRouteFound' }
  /** The service failed or answered something unexpected. */
  | { readonly kind: 'serviceError' };

/**
 * A service that computes routes along roads, such as OpenRouteService. Each provider is an
 * adapter in its own folder under `src/routing/` (such as `openrouteservice/`) that
 * implements this interface; the rest of the app only uses the interface, so providers can
 * be swapped.
 */
export interface RoutingService {
  /**
   * Computes the route between two points. A route through more points is routed one
   * segment at a time, so a change re-routes only the segments it touches.
   *
   * @param from - Where the route starts.
   * @param to - Where the route ends.
   * @returns The route, or why it could not be computed. It never rejects: expected
   *   failures, network errors included, are returned as a {@link RoutingError}.
   */
  route(from: GeoPoint, to: GeoPoint): Promise<Result<RoutedPath, RoutingError>>;
}
