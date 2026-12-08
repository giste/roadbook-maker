// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { err, type Result } from '@roadbook-maker/core';

import type { ControlPoints, RoutedPath, RoutingError, RoutingService } from '../routing-service';
import { mapErrorResponse } from './map-error-response';
import { parseDirectionsResponse } from './parse-directions-response';

/** The Directions API, run by HeiGIT. */
const DIRECTIONS_URL = 'https://api.heigit.org/openrouteservice/v2/directions';

/** How the route is travelled. Other profiles (trucks, bicycles) can be added when needed. */
const PROFILE = 'driving-car';

/** What {@link OpenRouteServiceRouting} needs to call the service. */
export interface OpenRouteServiceOptions {
  /** The user's API key, sent as is in the `Authorization` header. */
  readonly apiKey: string;
  /**
   * The function that makes the HTTP request. Tests pass a fake one; the app leaves it out
   * to use the browser's `fetch`.
   */
  readonly fetch?: typeof fetch;
}

/** Reads the body as JSON, or gives `null` if it is not JSON or cannot be read. */
async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Computes routes with the OpenRouteService Directions API, in GeoJSON
 * (`POST /v2/directions/{profile}/geojson`).
 */
export class OpenRouteServiceRouting implements RoutingService {
  readonly #apiKey: string;
  readonly #fetch: typeof fetch;

  constructor(options: OpenRouteServiceOptions) {
    this.#apiKey = options.apiKey;
    // An arrow function, not `fetch` itself: the browser's `fetch` throws if it is called
    // as a method of another object, as `this.#fetch(…)` would do.
    this.#fetch = options.fetch ?? ((input, init) => fetch(input, init));
  }

  async route(controlPoints: ControlPoints): Promise<Result<RoutedPath, RoutingError>> {
    let response: Response;
    try {
      response = await this.#fetch(`${DIRECTIONS_URL}/${PROFILE}/geojson`, {
        method: 'POST',
        headers: { Authorization: this.#apiKey, 'Content-Type': 'application/json' },
        // GeoJSON positions are [lon, lat].
        body: JSON.stringify({ coordinates: controlPoints.map(({ lon, lat }) => [lon, lat]) }),
      });
    } catch {
      // `fetch` rejects only when there is no answer at all, for example when offline.
      return err({ kind: 'network' });
    }

    const body = await readJson(response);
    if (!response.ok) return err(mapErrorResponse(response.status, body));
    return parseDirectionsResponse(body, controlPoints.length);
  }
}
