// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { renderHook } from '@testing-library/react';
import { createContext, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { useRequiredContext } from './use-required-context';

const NumberContext = createContext<number | null>(null);

function useNumber(): number {
  return useRequiredContext(NumberContext, 'useNumber', 'NumberProvider');
}

describe('useRequiredContext', () => {
  it('returns the value of the nearest provider', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <NumberContext value={42}>{children}</NumberContext>
    );

    const { result } = renderHook(() => useNumber(), { wrapper });

    expect(result.current).toBe(42);
  });

  it('returns a falsy value that a provider gives', () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <NumberContext value={0}>{children}</NumberContext>
    );

    const { result } = renderHook(() => useNumber(), { wrapper });

    expect(result.current).toBe(0);
  });

  it('throws, naming the hook and the provider, when there is no provider', () => {
    expect(() => renderHook(() => useNumber())).toThrow(
      'useNumber() must be used inside <NumberProvider>',
    );
  });
});
