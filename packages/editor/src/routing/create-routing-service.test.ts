// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { afterEach, describe, expect, it, vi } from 'vitest';

import { checkApiKey } from './check-api-key';
import { createRoutingService } from './create-routing-service';
import { OpenRouteServiceRouting } from './openrouteservice/openrouteservice-routing';

describe('createRoutingService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('creates the OpenRouteService adapter for openRouteService', () => {
    expect(createRoutingService('openRouteService', 'my-key')).toBeInstanceOf(
      OpenRouteServiceRouting,
    );
  });

  it("sends the given key with the browser's fetch", async () => {
    // Replace the global fetch for this test only, so no request leaves the machine.
    const fetchMock = vi.fn<typeof fetch>(() =>
      Promise.resolve(new Response('{}', { status: 500 })),
    );
    vi.stubGlobal('fetch', fetchMock);

    await checkApiKey(createRoutingService('openRouteService', 'my-key'));

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toMatchObject({ Authorization: 'my-key' });
  });
});
