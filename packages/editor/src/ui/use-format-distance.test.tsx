// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { IntlProvider } from 'use-intl';
import { describe, expect, it } from 'vitest';

import type { AppLocale } from '../i18n/locales';
import { useFormatDistance } from './use-format-distance';

/** The distance formatter of `locale`, with the unit unless `unit` is `false`. */
function formatterIn(locale: AppLocale, unit?: boolean) {
  function wrapper({ children }: { children: ReactNode }) {
    return (
      <IntlProvider locale={locale} messages={{}}>
        {children}
      </IntlProvider>
    );
  }
  return renderHook(() => useFormatDistance({ unit }), { wrapper }).result.current;
}

describe('useFormatDistance', () => {
  it('formats metres as kilometres with two decimals', () => {
    const format = formatterIn('en');

    expect(format(1234)).toBe('1.23 km');
    expect(format(0)).toBe('0.00 km');
    expect(format(50)).toBe('0.05 km');
  });

  it('rounds down to the hundredth of a kilometre, like an odometer', () => {
    expect(formatterIn('en')(1239.9)).toBe('1.23 km');
    expect(formatterIn('en')(9.9)).toBe('0.00 km');
  });

  it('formats in the app language', () => {
    expect(formatterIn('es')(1234)).toBe('1,23 km');
  });

  it('leaves out the unit and the thousands separators when asked', () => {
    expect(formatterIn('en', false)(1234567)).toBe('1234.56');
    expect(formatterIn('es', false)(1234567)).toBe('1234,56');
  });
});
