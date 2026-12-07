// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

// Ported from Roadbook Navigator's BeerColorSchemeTest.

import { describe, expect, it } from 'vitest';

import { contrastRatio } from './contrast';
import { type ColorScheme, colorScheme, DARK_COLOR_SCHEME, LIGHT_COLOR_SCHEME } from './palette';

/** WCAG AA minimum for normal-size text. */
const MIN_CONTRAST = 4.5;

/** Every content color, with the background it is drawn on. */
const CONTENT_PAIRS: readonly (readonly [keyof ColorScheme, keyof ColorScheme])[] = [
  ['onPrimary', 'primary'],
  ['onPrimaryContainer', 'primaryContainer'],
  ['onSecondary', 'secondary'],
  ['onSecondaryContainer', 'secondaryContainer'],
  ['onTertiary', 'tertiary'],
  ['onTertiaryContainer', 'tertiaryContainer'],
  ['onError', 'error'],
  ['onErrorContainer', 'errorContainer'],
  ['onBackground', 'background'],
  ['onSurface', 'surface'],
  ['onSurfaceVariant', 'surfaceVariant'],
  ['inverseOnSurface', 'inverseSurface'],
  ['inversePrimary', 'inverseSurface'],
  ['primary', 'surface'],
  ['onSurface', 'surfaceDim'],
  ['onSurface', 'surfaceBright'],
  ['onSurface', 'surfaceContainerLowest'],
  ['onSurface', 'surfaceContainerLow'],
  ['onSurface', 'surfaceContainer'],
  ['onSurface', 'surfaceContainerHigh'],
  ['onSurface', 'surfaceContainerHighest'],
  ['onSurfaceVariant', 'surfaceContainerHighest'],
  ['onPrimaryFixed', 'primaryFixed'],
  ['onPrimaryFixed', 'primaryFixedDim'],
  ['onPrimaryFixedVariant', 'primaryFixed'],
  ['onPrimaryFixedVariant', 'primaryFixedDim'],
  ['onSecondaryFixed', 'secondaryFixed'],
  ['onSecondaryFixed', 'secondaryFixedDim'],
  ['onSecondaryFixedVariant', 'secondaryFixed'],
  ['onSecondaryFixedVariant', 'secondaryFixedDim'],
  ['onTertiaryFixed', 'tertiaryFixed'],
  ['onTertiaryFixed', 'tertiaryFixedDim'],
  ['onTertiaryFixedVariant', 'tertiaryFixed'],
  ['onTertiaryFixedVariant', 'tertiaryFixedDim'],
];

/** Returns the content/background pairs of `scheme` below {@link MIN_CONTRAST}. */
function contrastFailures(scheme: ColorScheme): string[] {
  return CONTENT_PAIRS.flatMap(([content, background]) => {
    const ratio = contrastRatio(scheme[content], scheme[background]);
    return ratio < MIN_CONTRAST ? [`${content}/${background}=${ratio.toFixed(2)}`] : [];
  });
}

describe('colorScheme', () => {
  it('returns the dark scheme for dark mode', () => {
    expect(colorScheme(true)).toBe(DARK_COLOR_SCHEME);
  });

  it('returns the light scheme for light mode', () => {
    expect(colorScheme(false)).toBe(LIGHT_COLOR_SCHEME);
  });
});

describe.each([
  { name: 'light', scheme: LIGHT_COLOR_SCHEME },
  { name: 'dark', scheme: DARK_COLOR_SCHEME },
])('the $name scheme', ({ scheme }) => {
  it('gives every content color WCAG AA contrast on its background', () => {
    expect(contrastFailures(scheme)).toEqual([]);
  });

  // A screen only has one continuous color if the background and the surface are the same.
  it('uses the surface as the background', () => {
    expect(scheme.background).toBe(scheme.surface);
    expect(scheme.onBackground).toBe(scheme.onSurface);
  });

  it('uses only #RRGGBB colors', () => {
    for (const color of Object.values(scheme)) {
      expect(color).toMatch(/^#[0-9A-F]{6}$/);
    }
  });
});

// The primary is two beers used crosswise (see palette.ts), so the brand reads the same in
// both themes.
describe('the light and dark schemes', () => {
  it('swap the primary and the primary container', () => {
    expect(LIGHT_COLOR_SCHEME.primary).toBe(DARK_COLOR_SCHEME.primaryContainer);
    expect(LIGHT_COLOR_SCHEME.primaryContainer).toBe(DARK_COLOR_SCHEME.primary);
  });

  it('swap the content colors of the primary and the primary container', () => {
    expect(LIGHT_COLOR_SCHEME.onPrimary).toBe(DARK_COLOR_SCHEME.onPrimaryContainer);
    expect(LIGHT_COLOR_SCHEME.onPrimaryContainer).toBe(DARK_COLOR_SCHEME.onPrimary);
  });

  it('use the other scheme primary as their inverse primary', () => {
    expect(LIGHT_COLOR_SCHEME.inversePrimary).toBe(DARK_COLOR_SCHEME.primary);
    expect(DARK_COLOR_SCHEME.inversePrimary).toBe(LIGHT_COLOR_SCHEME.primary);
  });
});
