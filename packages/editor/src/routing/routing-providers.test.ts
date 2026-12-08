// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { ROUTING_PROVIDER_IDS, ROUTING_PROVIDERS } from './routing-providers';

describe('ROUTING_PROVIDERS', () => {
  it('has exactly one entry per provider id', () => {
    expect(Object.keys(ROUTING_PROVIDERS).sort()).toEqual([...ROUTING_PROVIDER_IDS].sort());
  });

  it.each(ROUTING_PROVIDER_IDS)('gives %s its own id', (providerId) => {
    expect(ROUTING_PROVIDERS[providerId].id).toBe(providerId);
  });

  it('asks for an OpenRouteService API key, with an https sign-up link', () => {
    const { auth } = ROUTING_PROVIDERS.openRouteService;

    expect(auth.type).toBe('apiKey');
    expect(new URL(auth.signupUrl).protocol).toBe('https:');
  });
});
