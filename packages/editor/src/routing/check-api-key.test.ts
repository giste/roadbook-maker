// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it, vi } from 'vitest';

import { err, ok } from '@roadbook-maker/core';

import { checkApiKey } from './check-api-key';
import type { RoutingError, RoutingService } from './routing-service';

/** A routing service that always fails with the given error. */
function failingWith(error: RoutingError): RoutingService {
  return { route: () => Promise.resolve(err(error)) };
}

describe('checkApiKey', () => {
  it('is valid when the service returns a route', async () => {
    const service: RoutingService = {
      route: () => Promise.resolve(ok({ coordinates: [], controlPointIndices: [] })),
    };
    expect(await checkApiKey(service)).toBe('valid');
  });

  it('asks for a route through two points', async () => {
    const route = vi.fn<RoutingService['route']>(() =>
      Promise.resolve(err({ kind: 'network' } as const)),
    );
    await checkApiKey({ route });

    expect(route).toHaveBeenCalledOnce();
    expect(route.mock.calls[0]?.[0]).toHaveLength(2);
  });

  it.each([
    ['invalidKey', 'invalidKey'],
    ['quotaExceeded', 'quotaExceeded'],
    // The service accepted the key before looking for a route.
    ['noRouteFound', 'valid'],
    ['network', 'unchecked'],
    ['serviceError', 'unchecked'],
  ] as const)('turns a %s error into %s', async (kind, expected) => {
    expect(await checkApiKey(failingWith({ kind }))).toBe(expected);
  });
});
