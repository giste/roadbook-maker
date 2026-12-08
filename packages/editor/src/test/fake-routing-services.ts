// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Result } from '@roadbook-maker/core';

import type { RoutingProviderId } from '../routing/routing-providers';
import type {
  ControlPoints,
  RoutedPath,
  RoutingError,
  RoutingService,
} from '../routing/routing-service';
import type { RoutingServiceFactory } from '../ui/routing-service-context';

/** A route request made to a {@link FakeRoutingServices} service, waiting for its answer. */
export interface FakeRouteRequest {
  readonly providerId: RoutingProviderId;
  readonly apiKey: string;
  readonly controlPoints: ControlPoints;
  /** Answers the request, as the service would. */
  readonly answer: (result: Result<RoutedPath, RoutingError>) => void;
}

/**
 * Routing services for tests. {@link FakeRoutingServices.create} is a
 * {@link RoutingServiceFactory}: every request of its services is recorded in
 * {@link FakeRoutingServices.requests} and waits until the test answers it.
 */
export class FakeRoutingServices {
  /** Every request, oldest first. */
  readonly requests: FakeRouteRequest[] = [];

  /** Creates a service. An arrow function, so it can be passed on its own. */
  readonly create: RoutingServiceFactory = (providerId, apiKey): RoutingService => ({
    route: (controlPoints) =>
      new Promise((resolve) => {
        this.requests.push({ providerId, apiKey, controlPoints, answer: resolve });
      }),
  });
}
