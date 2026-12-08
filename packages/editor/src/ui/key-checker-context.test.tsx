// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { FakeKeyChecker } from '../test/fake-key-checker';
import { KeyCheckerProvider, useKeyChecker } from './key-checker-context';

describe('useKeyChecker', () => {
  it('returns the checker of the nearest KeyCheckerProvider', () => {
    const checker = new FakeKeyChecker();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <KeyCheckerProvider checker={checker}>{children}</KeyCheckerProvider>
    );

    const { result } = renderHook(() => useKeyChecker(), { wrapper });

    expect(result.current).toBe(checker);
  });

  it('throws when there is no KeyCheckerProvider', () => {
    expect(() => renderHook(() => useKeyChecker())).toThrow(
      'useKeyChecker() must be used inside a KeyCheckerProvider',
    );
  });
});
