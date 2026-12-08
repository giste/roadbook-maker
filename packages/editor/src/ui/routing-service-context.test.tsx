// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { FakeRoutingServices } from '../test/fake-routing-services';
import { RoutingServiceProvider, useRoutingServiceFactory } from './routing-service-context';

describe('useRoutingServiceFactory', () => {
  it('returns the factory of the nearest RoutingServiceProvider', () => {
    const { create } = new FakeRoutingServices();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <RoutingServiceProvider createService={create}>{children}</RoutingServiceProvider>
    );

    const { result } = renderHook(() => useRoutingServiceFactory(), { wrapper });

    expect(result.current).toBe(create);
  });

  it('throws when there is no RoutingServiceProvider', () => {
    expect(() => renderHook(() => useRoutingServiceFactory())).toThrow(
      'useRoutingServiceFactory() must be used inside a RoutingServiceProvider',
    );
  });
});
