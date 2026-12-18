// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { geoPoint, type GeoPoint } from '@roadbook-maker/core';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { IntlProvider } from 'use-intl';
import { describe, expect, it } from 'vitest';

import type { AppLocale } from '../i18n/locales';
import { MESSAGES } from '../i18n/messages';
import { useFormatPosition } from './use-format-position';

/** The position formatter of `locale`. */
function formatterIn(locale: AppLocale) {
  function wrapper({ children }: { children: ReactNode }) {
    return (
      <IntlProvider locale={locale} messages={MESSAGES[locale]}>
        {children}
      </IntlProvider>
    );
  }
  return renderHook(() => useFormatPosition(), { wrapper }).result.current;
}

/** The point at `lat` and `lon`, which must be valid. */
function at(lat: number, lon: number): GeoPoint {
  const result = geoPoint({ lat, lon });
  if (!result.ok) throw new Error('Invalid test point');
  return result.value;
}

describe('useFormatPosition', () => {
  it('formats degrees and minutes with three decimals, north and west', () => {
    // 40.61058333° is 40° and 36.635'; 3.71465° is 3° and 42.879'.
    expect(formatterIn('en')(at(40.61058333, -3.71465))).toEqual({
      latitude: "40°36.635'N",
      longitude: "3°42.879'W",
    });
  });

  it('shows south and east with their letters, not a sign', () => {
    expect(formatterIn('en')(at(-33.5, 151.25))).toEqual({
      latitude: "33°30.000'S",
      longitude: "151°15.000'E",
    });
  });

  it('pads the minutes to two digits', () => {
    expect(formatterIn('en')(at(1.1, 0)).latitude).toBe("1°06.000'N");
  });

  it('carries minutes that round up to 60 into the degrees', () => {
    expect(formatterIn('en')(at(40.9999999, 0)).latitude).toBe("41°00.000'N");
  });

  it('formats in the app language, with O for west in Spanish', () => {
    expect(formatterIn('es')(at(40.61058333, -3.71465))).toEqual({
      latitude: "40°36,635'N",
      longitude: "3°42,879'O",
    });
  });
});
