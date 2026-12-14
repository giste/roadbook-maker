// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  BOCK_SHADES,
  contrastRatio,
  DARK_COLOR_SCHEME,
  KRIEK_SHADES,
  LIGHT_COLOR_SCHEME,
  SAGE_SHADES,
  STRAW_SHADES,
} from '@giste/theme';
import { DEFAULT_THEME, defaultVariantColorsResolver, mergeMantineTheme } from '@mantine/core';
import { describe, expect, it } from 'vitest';

import {
  beerCssVariablesResolver,
  beerTheme,
  beerVariantColorResolver,
  ROLE_COLORS,
} from './mantine-theme';

/** The full Mantine theme: Mantine's defaults with our overrides. */
const theme = mergeMantineTheme(DEFAULT_THEME, beerTheme);

describe('beerTheme', () => {
  it('has the beer shades as Mantine colors', () => {
    expect(theme.colors.bock).toEqual(BOCK_SHADES);
  });

  it('has the secondary, tertiary and error roles as straw, sage and kriek', () => {
    expect(theme.colors.secondary).toEqual(STRAW_SHADES);
    expect(theme.colors.tertiary).toEqual(SAGE_SHADES);
    expect(theme.colors.error).toEqual(KRIEK_SHADES);
  });

  it('shows the hand cursor on links and controls', () => {
    expect(theme.cursorType).toBe('pointer');
  });

  it('uses bock as the primary color in light and tripel in dark', () => {
    expect(theme.primaryColor).toBe('primary');
    expect(theme.colors.primary).toMatchObject({ light: 'bock', dark: 'tripel' });
  });
});

describe('beerCssVariablesResolver in both schemes', () => {
  const variables = beerCssVariablesResolver(theme).variables;

  it.each<[`--${string}`, string]>([
    ['--beer-light-primary', LIGHT_COLOR_SCHEME.primary],
    ['--beer-light-on-primary', LIGHT_COLOR_SCHEME.onPrimary],
    ['--beer-light-on-surface', LIGHT_COLOR_SCHEME.onSurface],
    ['--beer-light-primary-container', LIGHT_COLOR_SCHEME.primaryContainer],
    ['--beer-light-on-primary-container', LIGHT_COLOR_SCHEME.onPrimaryContainer],
    ['--beer-light-secondary', LIGHT_COLOR_SCHEME.secondary],
    ['--beer-light-on-secondary', LIGHT_COLOR_SCHEME.onSecondary],
    ['--beer-dark-primary', DARK_COLOR_SCHEME.primary],
    ['--beer-dark-on-primary', DARK_COLOR_SCHEME.onPrimary],
    ['--beer-dark-on-surface', DARK_COLOR_SCHEME.onSurface],
    ['--beer-dark-primary-container', DARK_COLOR_SCHEME.primaryContainer],
    ['--beer-dark-on-primary-container', DARK_COLOR_SCHEME.onPrimaryContainer],
    ['--beer-dark-secondary', DARK_COLOR_SCHEME.secondary],
    ['--beer-dark-on-secondary', DARK_COLOR_SCHEME.onSecondary],
  ])('sets %s to the palette color %s', (variable, color) => {
    expect(variables[variable]).toBe(color);
  });
});

describe.each([
  { name: 'light', scheme: LIGHT_COLOR_SCHEME },
  { name: 'dark', scheme: DARK_COLOR_SCHEME },
] as const)('beerCssVariablesResolver in the $name scheme', ({ name, scheme }) => {
  const variables = beerCssVariablesResolver(theme)[name];

  // A CSS variable name is any string that starts with `--`.
  it.each<[`--${string}`, string]>([
    ['--mantine-color-body', scheme.surface],
    ['--mantine-color-text', scheme.onSurface],
    ['--mantine-color-error', scheme.error],
    ['--mantine-color-primary-filled', scheme.primary],
    ['--mantine-primary-color-contrast', scheme.onPrimary],
    ['--beer-secondary', scheme.secondary],
    ['--beer-on-secondary', scheme.onSecondary],
    ['--beer-error-container', scheme.errorContainer],
    ['--beer-on-error-container', scheme.onErrorContainer],
    ['--beer-outline', scheme.outline],
  ])('sets %s to the palette color %s', (variable, color) => {
    expect(variables[variable]).toBe(color);
  });
});

describe('beerVariantColorResolver', () => {
  it('draws each variant of a role with its --beer-* variables', () => {
    const resolve = (variant: string) =>
      beerVariantColorResolver({ color: 'secondary', theme, variant });

    expect(resolve('filled')).toMatchObject({
      background: 'var(--beer-secondary)',
      color: 'var(--beer-on-secondary)',
    });
    expect(resolve('light')).toMatchObject({
      background: 'var(--beer-secondary-container)',
      color: 'var(--beer-on-secondary-container)',
    });
    expect(resolve('outline')).toMatchObject({
      background: 'transparent',
      color: 'var(--beer-secondary)',
      border: expect.stringContaining('var(--beer-outline)') as unknown,
    });
    expect(resolve('subtle')).toMatchObject({
      background: 'transparent',
      color: 'var(--beer-secondary)',
    });
  });

  it('uses the primary role when there is no color', () => {
    expect(beerVariantColorResolver({ color: undefined, theme, variant: 'filled' })).toEqual(
      beerVariantColorResolver({ color: 'primary', theme, variant: 'filled' }),
    );
  });

  it.each([
    { case: 'a color that is not a role', color: 'bock', variant: 'filled' },
    { case: 'a role with a shade', color: 'secondary.3', variant: 'filled' },
    { case: 'another variant', color: 'secondary', variant: 'default' },
  ])("gives Mantine's default colors for $case", ({ color, variant }) => {
    const input = { color, theme, variant };

    expect(beerVariantColorResolver(input)).toEqual(defaultVariantColorsResolver(input));
  });
});

describe.each([
  { name: 'light', scheme: LIGHT_COLOR_SCHEME },
  { name: 'dark', scheme: DARK_COLOR_SCHEME },
] as const)('what the variants draw in the $name scheme', ({ name, scheme }) => {
  // Read with any string, since the names come from the drawn values.
  const variables: Record<string, string | undefined> = beerCssVariablesResolver(theme)[name];

  /** The color a CSS value stands for: a `var(--x)` is the scheme's value of `--x`. */
  function colorOf(value: string): string {
    if (value === 'transparent') return scheme.surface;
    const variable = /^var\((--[\w-]+)\)$/.exec(value)?.[1];
    const color = variable === undefined ? undefined : variables[variable];
    if (color === undefined) throw new Error(`No color for ${value}`);
    return color;
  }

  const cases = ROLE_COLORS.flatMap((color) =>
    ['filled', 'light', 'outline', 'subtle'].map((variant) => ({ color, variant })),
  );

  it.each(cases)('$variant $color has AA contrast (4.5:1)', ({ color, variant }) => {
    const drawn = beerVariantColorResolver({ color, theme, variant });

    const ratio = contrastRatio(colorOf(drawn.color), colorOf(drawn.background));

    expect(ratio, `${variant} ${color}=${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
  });
});
