// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/** Every routing provider the app supports. For now, only OpenRouteService. */
export const ROUTING_PROVIDER_IDS = ['openRouteService'] as const;

/**
 * Identifies a routing provider, for example in the name of the storage entry of its API
 * key: one of {@link ROUTING_PROVIDER_IDS}.
 */
export type RoutingProviderId = (typeof ROUTING_PROVIDER_IDS)[number];

/**
 * What a provider needs from the user before it can route. Check `type` to know which
 * case it is; the settings screen shows the matching fields.
 */
export type ProviderAuth =
  /** Nothing: the provider can be used right away. */
  | { readonly type: 'none' }
  /** An API key that the user gets from the provider, at `signupUrl`. */
  | { readonly type: 'apiKey'; readonly signupUrl: string };

/** A routing provider: who it is and what it needs from the user. */
export interface RoutingProvider {
  /** Its identifier, the same as its key in {@link ROUTING_PROVIDERS}. */
  readonly id: RoutingProviderId;
  /** Its product name, shown as is: product names are not translated (AGENTS.md §8). */
  readonly name: string;
  /** What the user must provide before routing with it. */
  readonly auth: ProviderAuth;
}

/**
 * Every routing provider, by id. `satisfies` checks that there is one valid entry per
 * provider, while keeping the exact type of each entry, so for example
 * `ROUTING_PROVIDERS.openRouteService.auth.signupUrl` is known to exist.
 */
export const ROUTING_PROVIDERS = {
  openRouteService: {
    id: 'openRouteService',
    name: 'OpenRouteService',
    auth: { type: 'apiKey', signupUrl: 'https://account.heigit.org/signup' },
  },
} as const satisfies Record<RoutingProviderId, RoutingProvider>;
