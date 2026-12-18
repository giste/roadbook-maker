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
 *   primary and secondary roles of each scheme as `--beer-light-*` and `--beer-dark-*`, for
 *   what is drawn on the map, whose scheme can differ from the app's.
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
import {
  createTheme,
  type CSSVariablesResolver,
  defaultVariantColorsResolver,
  rem,
  SegmentedControl,
  type VariantColorsResolver,
  virtualColor,
} from '@mantine/core';

import segmentedControlClasses from './segmented-control.module.css';

/** The palette's roles that are Mantine colors, and that {@link beerVariantColorResolver} draws. */
export const ROLE_COLORS = ['primary', 'secondary', 'tertiary', 'error'] as const;

/** One of {@link ROLE_COLORS}. */
export type RoleColor = (typeof ROLE_COLORS)[number];

/** Whether `color` is one of the palette's roles. */
function isRoleColor(color: string): color is RoleColor {
  return (ROLE_COLORS as readonly string[]).includes(color);
}

/**
 * The color of `background` on hover: a layer of its `content` color at 8% over it, as
 * Material 3 state layers.
 */
function hoverOf(background: string, content: string): string {
  return `color-mix(in srgb, ${background}, ${content} 8%)`;
}

/** No visible border, but its width, so every variant has the same size. */
const NO_BORDER = `${rem(1)} solid transparent`;

/**
 * Decides the colors of Mantine's variants (`filled`, `light`, `outline`, `subtle`) for the
 * palette's roles, in every component that has them (Button, Alert, ActionIcon, Badge, …):
 *
 * - `filled`: the role, with its content color (`primary` and `onPrimary`).
 * - `light`: the role's container, with its content color (`primaryContainer` and
 *   `onPrimaryContainer`), so it stands apart from the surface.
 * - `outline`: the role's color as text, with the outline role as border.
 * - `subtle`: the role's color as text, with no background.
 *
 * Mantine calls it once for both schemes, so it returns the `--beer-*` variables that
 * {@link beerCssVariablesResolver} sets for each scheme. Any other color, a color with a
 * shade (`secondary.3`) or another variant gets Mantine's default colors.
 */
export const beerVariantColorResolver: VariantColorsResolver = (input) => {
  const color = input.color ?? input.theme.primaryColor;
  if (!isRoleColor(color)) return defaultVariantColorsResolver(input);

  const role = `var(--beer-${color})`;
  const onRole = `var(--beer-on-${color})`;
  const container = `var(--beer-${color}-container)`;
  const onContainer = `var(--beer-on-${color}-container)`;

  switch (input.variant) {
    case 'filled':
      return { background: role, hover: hoverOf(role, onRole), color: onRole, border: NO_BORDER };
    case 'light':
      return {
        background: container,
        hover: hoverOf(container, onContainer),
        color: onContainer,
        border: NO_BORDER,
      };
    case 'outline':
      return {
        background: 'transparent',
        hover: hoverOf('transparent', role),
        color: role,
        border: `${rem(1)} solid var(--beer-outline)`,
      };
    case 'subtle':
      return {
        background: 'transparent',
        hover: hoverOf('transparent', role),
        color: role,
        border: NO_BORDER,
      };
    default:
      return defaultVariantColorsResolver(input);
  }
};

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
  // The hand cursor on links and controls (Anchor, Checkbox, SegmentedControl, …), as most
  // websites show it. Mantine's default is the arrow.
  cursorType: 'pointer',
  variantColorResolver: beerVariantColorResolver,
  // Shade 6 is tone 40 (bock), shade 2 is tone 80, the Material 3 tones of primary.
  primaryShade: { light: 6, dark: 2 },
  // Mantine's own black and white, used for example as the text of filled buttons.
  white: LIGHT_COLOR_SCHEME.surface,
  black: LIGHT_COLOR_SCHEME.onSurface,
  components: {
    // As Roadbook Navigator's segmented buttons: the selected option filled with primary, its
    // content in onPrimary, and no shadow. The rest is in segmented-control.module.css.
    SegmentedControl: SegmentedControl.extend({
      classNames: segmentedControlClasses,
      vars: () => ({
        root: {
          '--sc-color': 'var(--beer-primary)',
          '--sc-label-color': 'var(--beer-on-primary)',
          '--sc-shadow': 'none',
        },
      }),
    }),
  },
});

/**
 * The `--beer-*` variables of one role: for example `--beer-error`, `--beer-on-error`,
 * `--beer-error-container` and `--beer-on-error-container`.
 */
function roleVariables(
  role: RoleColor,
  colors: { color: string; onColor: string; container: string; onContainer: string },
): Record<string, string> {
  return {
    [`--beer-${role}`]: colors.color,
    [`--beer-on-${role}`]: colors.onColor,
    [`--beer-${role}-container`]: colors.container,
    [`--beer-on-${role}-container`]: colors.onContainer,
  };
}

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
    // Each role, its container and their content colors, for beerVariantColorResolver.
    ...roleVariables('primary', {
      color: scheme.primary,
      onColor: scheme.onPrimary,
      container: scheme.primaryContainer,
      onContainer: scheme.onPrimaryContainer,
    }),
    ...roleVariables('secondary', {
      color: scheme.secondary,
      onColor: scheme.onSecondary,
      container: scheme.secondaryContainer,
      onContainer: scheme.onSecondaryContainer,
    }),
    ...roleVariables('tertiary', {
      color: scheme.tertiary,
      onColor: scheme.onTertiary,
      container: scheme.tertiaryContainer,
      onContainer: scheme.onTertiaryContainer,
    }),
    ...roleVariables('error', {
      color: scheme.error,
      onColor: scheme.onError,
      container: scheme.errorContainer,
      onContainer: scheme.onErrorContainer,
    }),
    '--beer-outline': scheme.outline,
    // Dark on a light scheme and light on a dark one: the roadbook's waypoint numbers.
    '--beer-inverse-surface': scheme.inverseSurface,
    '--beer-inverse-on-surface': scheme.inverseOnSurface,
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
 * The primary and secondary roles of one scheme, as `--beer-<name>-*`: for example
 * `--beer-dark-primary`.
 */
function mapSchemeVariables(name: 'light' | 'dark', scheme: ColorScheme): Record<string, string> {
  return {
    [`--beer-${name}-primary`]: scheme.primary,
    [`--beer-${name}-on-primary`]: scheme.onPrimary,
    [`--beer-${name}-on-surface`]: scheme.onSurface,
    [`--beer-${name}-primary-container`]: scheme.primaryContainer,
    [`--beer-${name}-on-primary-container`]: scheme.onPrimaryContainer,
    [`--beer-${name}-secondary`]: scheme.secondary,
    [`--beer-${name}-on-secondary`]: scheme.onSecondary,
  };
}

/**
 * The roles of both schemes, whatever the app's color scheme: for what is drawn on the map,
 * which can be light in a dark app or dark in a light one (for example the map markers).
 */
const MAP_VARIABLES: Record<string, string> = {
  ...mapSchemeVariables('light', LIGHT_COLOR_SCHEME),
  ...mapSchemeVariables('dark', DARK_COLOR_SCHEME),
};

/** Mantine merges these variables over its defaults. */
export const beerCssVariablesResolver: CSSVariablesResolver = () => ({
  variables: MAP_VARIABLES,
  light: schemeVariables(LIGHT_COLOR_SCHEME),
  dark: schemeVariables(DARK_COLOR_SCHEME),
});
