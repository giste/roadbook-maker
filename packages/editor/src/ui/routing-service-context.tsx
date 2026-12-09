// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { createContext, type ReactNode, use } from 'react';

import type { RoutingProviderId } from '../routing/routing-providers';
import type { RoutingService } from '../routing/routing-service';

/**
 * Creates the routing service of a provider for an API key. The app uses the real one,
 * `createRoutingService` (`src/main.tsx`); tests use a fake, so they make no network calls.
 */
export type RoutingServiceFactory = (
  providerId: RoutingProviderId,
  apiKey: string,
) => RoutingService;

/** The factory given to every component below a {@link RoutingServiceProvider}. */
const RoutingServiceContext = createContext<RoutingServiceFactory | null>(null);

/** Props of {@link RoutingServiceProvider}. */
export interface RoutingServiceProviderProps {
  /** The factory that components below get from {@link useRoutingServiceFactory}. */
  readonly createService: RoutingServiceFactory;
  readonly children: ReactNode;
}

/** Gives a routing service factory to every component inside it. */
export function RoutingServiceProvider({ createService, children }: RoutingServiceProviderProps) {
  return <RoutingServiceContext value={createService}>{children}</RoutingServiceContext>;
}

/**
 * Returns the routing service factory of the nearest {@link RoutingServiceProvider}.
 *
 * @throws Error if there is no `RoutingServiceProvider` above: a programming error.
 */
export function useRoutingServiceFactory(): RoutingServiceFactory {
  const createService = use(RoutingServiceContext);
  if (createService === null) {
    throw new Error('useRoutingServiceFactory() must be used inside a RoutingServiceProvider');
  }
  return createService;
}
