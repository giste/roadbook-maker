// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { GeoPoint, Result } from '@roadbook-maker/core';

/**
 * A raw coordinate of a line, as `[longitude, latitude]` in degrees: GeoJSON's `Position`,
 * in the order MapLibre and Turf use. Used for bulk geometry, which is not checked point by
 * point like a {@link GeoPoint}.
 */
export type Position = readonly [lon: number, lat: number];

/**
 * The control points of a route, in order. The type requires at least two: a start and
 * an end, with any number of points in between.
 */
export type ControlPoints = readonly [GeoPoint, GeoPoint, ...GeoPoint[]];

/** A route that follows roads through the control points, as a routing service returns it. */
export interface RoutedPath {
  /** The points of the line, from the first control point to the last. */
  readonly coordinates: readonly Position[];
  /**
   * Where each control point falls on the line: an index into {@link coordinates}, one per
   * control point, in the same order. Used to find which segment a point of the line is in.
   */
  readonly controlPointIndices: readonly number[];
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
 * adapter in `src/infrastructure` that implements this interface; the rest of the app only
 * uses the interface, so providers can be swapped.
 */
export interface RoutingService {
  /**
   * Computes the route through the control points, in order.
   *
   * @param controlPoints - At least two points: start, optional points in between, and end.
   * @returns The route, or why it could not be computed. It never rejects: expected
   *   failures, network errors included, are returned as a {@link RoutingError}.
   */
  route(controlPoints: ControlPoints): Promise<Result<RoutedPath, RoutingError>>;
}
