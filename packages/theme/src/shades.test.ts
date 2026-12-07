// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { argbFromHex, hexFromArgb, TonalPalette } from '@material/material-color-utilities';
import { describe, expect, it } from 'vitest';

import { DARK_COLOR_SCHEME as DARK, LIGHT_COLOR_SCHEME as LIGHT } from './palette';
import {
  BOCK_SHADES,
  KRIEK_SHADES,
  SAGE_SHADES,
  SHADE_TONES,
  type Shades,
  STRAW_SHADES,
  TRIPEL_SHADES,
} from './shades';

interface Scale {
  name: string;
  shades: Shades;
  /** The color the missing tones are generated from. */
  seed: string;
  /** The tones the palette defines, which the scale must keep. */
  paletteTones: Partial<Record<(typeof SHADE_TONES)[number], string>>;
}

const SCALES: Scale[] = [
  {
    name: 'bock',
    shades: BOCK_SHADES,
    seed: LIGHT.primary,
    paletteTones: {
      90: LIGHT.primaryFixed,
      80: LIGHT.primaryFixedDim,
      40: LIGHT.primary,
      30: LIGHT.onPrimaryFixedVariant,
      10: LIGHT.onPrimaryFixed,
    },
  },
  { name: 'tripel', shades: TRIPEL_SHADES, seed: DARK.primary, paletteTones: {} },
  {
    name: 'straw',
    shades: STRAW_SHADES,
    seed: LIGHT.secondary,
    paletteTones: {
      90: LIGHT.secondaryFixed,
      80: LIGHT.secondaryFixedDim,
      40: LIGHT.secondary,
      30: LIGHT.onSecondaryFixedVariant,
      10: LIGHT.onSecondaryFixed,
    },
  },
  {
    name: 'sage',
    shades: SAGE_SHADES,
    seed: LIGHT.tertiary,
    paletteTones: {
      90: LIGHT.tertiaryFixed,
      80: LIGHT.tertiaryFixedDim,
      40: LIGHT.tertiary,
      30: LIGHT.onTertiaryFixedVariant,
      10: LIGHT.onTertiaryFixed,
    },
  },
  {
    name: 'kriek',
    shades: KRIEK_SHADES,
    seed: LIGHT.error,
    paletteTones: {
      90: LIGHT.errorContainer,
      80: DARK.error,
      30: DARK.errorContainer,
      20: DARK.onError,
      10: LIGHT.onErrorContainer,
    },
  },
];

describe.each(SCALES)('$name shades', ({ shades, seed, paletteTones }) => {
  it('keep the palette tones and take the others from the HCT tonal palette of the seed', () => {
    const generated = TonalPalette.fromInt(argbFromHex(seed));
    const expected = SHADE_TONES.map(
      (tone) => paletteTones[tone] ?? hexFromArgb(generated.tone(tone)).toUpperCase(),
    );

    expect(shades).toEqual(expected);
  });
});
