// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { IntlProvider } from 'use-intl';
import { describe, expect, it } from 'vitest';

import { useFormatTurn } from './use-format-turn';

/** The turn formatter, in English. */
function formatter() {
  function wrapper({ children }: { children: ReactNode }) {
    return (
      <IntlProvider locale="en" messages={{}}>
        {children}
      </IntlProvider>
    );
  }
  return renderHook(() => useFormatTurn(), { wrapper }).result.current;
}

describe('useFormatTurn', () => {
  it.each([
    ['right', 90, '+90°'],
    ['left', -90, '-90°'],
    ['straight on', 0, '0°'],
    ['to the nearest degree', 44.6, '+45°'],
    ['almost straight on, with no sign', -0.4, '0°'],
    ['a U-turn', 180, '+180°'],
    ['almost a U-turn to the left, as a U-turn', -179.9, '+180°'],
  ])('formats %s', (_name, degrees, expected) => {
    expect(formatter()(degrees)).toBe(expected);
  });
});
