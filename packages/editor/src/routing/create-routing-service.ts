// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { OpenRouteServiceRouting } from './openrouteservice/openrouteservice-routing';
import type { RoutingProviderId } from './routing-providers';
import type { RoutingService } from './routing-service';

/**
 * How to create the service of each provider. The `Record` type requires one entry per
 * provider, so adding a provider without its adapter is a compile error.
 */
const SERVICE_FACTORIES: Record<RoutingProviderId, (apiKey: string) => RoutingService> = {
  openRouteService: (apiKey) => new OpenRouteServiceRouting({ apiKey }),
};

/**
 * Creates the routing service of a provider, so the rest of the app does not need to know
 * which adapter each provider uses.
 *
 * @param providerId - The provider to route with.
 * @param apiKey - The user's API key for that provider.
 * @returns A service that routes with that provider and key.
 */
export function createRoutingService(
  providerId: RoutingProviderId,
  apiKey: string,
): RoutingService {
  return SERVICE_FACTORIES[providerId](apiKey);
}
