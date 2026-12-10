// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  BOCK_SHADES,
  DARK_COLOR_SCHEME,
  KRIEK_SHADES,
  LIGHT_COLOR_SCHEME,
  SAGE_SHADES,
  STRAW_SHADES,
} from '@giste/theme';
import { DEFAULT_THEME, mergeMantineTheme } from '@mantine/core';
import { describe, expect, it } from 'vitest';

import { beerCssVariablesResolver, beerTheme } from './mantine-theme';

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
    ['--beer-light-primary-container', LIGHT_COLOR_SCHEME.primaryContainer],
    ['--beer-light-on-primary-container', LIGHT_COLOR_SCHEME.onPrimaryContainer],
  ])('sets %s to the light palette color %s', (variable, color) => {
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
  ])('sets %s to the palette color %s', (variable, color) => {
    expect(variables[variable]).toBe(color);
  });
});
