// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * The Mantine adapter of the Giste beer palette (`@giste/theme`).
 *
 * It lives in the editor until another app needs it (AGENTS.md §7.1). It has two parts:
 * - {@link beerTheme}: the beer shades as Mantine colors, and the palette's roles
 *   (`primary`, `secondary`, `tertiary`, `error`) as Mantine colors made of them. Primary is
 *   bock in the light scheme and tripel in the dark one, as in Roadbook Navigator.
 * - {@link beerCssVariablesResolver}: maps the palette's Material 3 roles (surface,
 *   onSurface, error, …) to the CSS variables Mantine components read, and publishes the
 *   light scheme's primary roles as `--beer-light-*` for what is drawn on the light maps.
 */

import {
  type ColorScheme,
  BOCK_SHADES,
  DARK_COLOR_SCHEME,
  KRIEK_SHADES,
  LIGHT_COLOR_SCHEME,
  SAGE_SHADES,
  STRAW_SHADES,
  TRIPEL_SHADES,
} from '@giste/theme';
import { createTheme, type CSSVariablesResolver, virtualColor } from '@mantine/core';

export const beerTheme = createTheme({
  colors: {
    bock: BOCK_SHADES,
    tripel: TRIPEL_SHADES,
    straw: STRAW_SHADES,
    sage: SAGE_SHADES,
    kriek: KRIEK_SHADES,
    // The palette's Material 3 roles as Mantine colors, so components name a role
    // (`color="secondary"`), never a beer. A virtual color takes its shades from another
    // color, depending on the scheme: primary is bock in light and tripel in dark. The
    // others keep their beer in both, in the shade of `primaryShade`.
    primary: virtualColor({ name: 'primary', light: 'bock', dark: 'tripel' }),
    secondary: STRAW_SHADES,
    tertiary: SAGE_SHADES,
    error: KRIEK_SHADES,
  },
  primaryColor: 'primary',
  // Shade 6 is tone 40 (bock), shade 2 is tone 80, the Material 3 tones of primary.
  primaryShade: { light: 6, dark: 2 },
  // Mantine's own black and white, used for example as the text of filled buttons.
  white: LIGHT_COLOR_SCHEME.surface,
  black: LIGHT_COLOR_SCHEME.onSurface,
});

/** The Mantine CSS variables of one scheme, taken from its roles. */
function schemeVariables(scheme: ColorScheme): Record<string, string> {
  return {
    '--mantine-color-body': scheme.surface,
    '--mantine-color-text': scheme.onSurface,
    '--mantine-color-bright': scheme.onSurface,
    '--mantine-color-dimmed': scheme.onSurfaceVariant,
    '--mantine-color-placeholder': scheme.onSurfaceVariant,
    '--mantine-color-anchor': scheme.primary,
    '--mantine-color-error': scheme.error,
    // The exact palette primary; the shades only come close in the dark scheme.
    '--mantine-color-primary-filled': scheme.primary,
    '--mantine-primary-color-contrast': scheme.onPrimary,
    '--mantine-color-primary-contrast': scheme.onPrimary,
    // The secondary role and its content color, for components that use them directly.
    '--beer-secondary': scheme.secondary,
    '--beer-on-secondary': scheme.onSecondary,
    // The "default" variant: inputs and neutral buttons.
    '--mantine-color-default': scheme.surface,
    '--mantine-color-default-hover': scheme.surfaceContainerHigh,
    '--mantine-color-default-color': scheme.onSurface,
    '--mantine-color-default-border': scheme.outline,
    '--mantine-color-disabled': scheme.surfaceContainerHighest,
    '--mantine-color-disabled-color': scheme.outline,
    '--mantine-color-disabled-border': scheme.outlineVariant,
  };
}

/**
 * The light scheme's primary roles, whatever the color scheme: for what is drawn on the
 * base maps, which are light in both schemes (for example the map markers).
 */
const LIGHT_SURFACE_VARIABLES: Record<string, string> = {
  '--beer-light-primary': LIGHT_COLOR_SCHEME.primary,
  '--beer-light-on-primary': LIGHT_COLOR_SCHEME.onPrimary,
  '--beer-light-primary-container': LIGHT_COLOR_SCHEME.primaryContainer,
  '--beer-light-on-primary-container': LIGHT_COLOR_SCHEME.onPrimaryContainer,
};

/** Mantine merges these variables over its defaults. */
export const beerCssVariablesResolver: CSSVariablesResolver = () => ({
  variables: LIGHT_SURFACE_VARIABLES,
  light: schemeVariables(LIGHT_COLOR_SCHEME),
  dark: schemeVariables(DARK_COLOR_SCHEME),
});
