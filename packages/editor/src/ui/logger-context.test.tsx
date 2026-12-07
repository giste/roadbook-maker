// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { FakeLogger } from '@giste/logger/testing';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { LoggerProvider, useLogger } from './logger-context';

describe('useLogger', () => {
  it('returns the logger of the nearest LoggerProvider', () => {
    const logger = new FakeLogger();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <LoggerProvider logger={logger}>{children}</LoggerProvider>
    );

    const { result } = renderHook(() => useLogger(), { wrapper });

    expect(result.current).toBe(logger);
  });

  it('throws when there is no LoggerProvider', () => {
    expect(() => renderHook(() => useLogger())).toThrow(
      'useLogger() must be used inside a LoggerProvider',
    );
  });
});
