// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

// The Giste beer palette, ported from Roadbook Navigator's `:core`
// (core/src/main/java/dev/giste/core/ui/theme/ui/BeerColorScheme.kt). The two apps keep
// separate copies: when a color changes in one, change it in the other too.
//
// Beer styles use the color of their typical SRM (Standard Reference Method) value; HCT
// values are hue, chroma and tone as Material Color Utilities computes them.
//
// - Primary: two beers used crosswise, each always with the same content color.
//   - Bock (SRM 18, #A63E00, HCT 42/62/40) with foam (#FFF8F3) on it: 6.0:1.
//   - Tripel (SRM 6, #F8A600, HCT 74/59/74) with stout (#18120D) on it: 9.2:1.
//   The light scheme uses bock as primary and tripel as primaryContainer; the dark scheme
//   swaps them, and each inversePrimary is the other scheme's primary, so the brand reads
//   the same in both themes. The light container is a bright gold (tone 74, not 90) that
//   stays visible in sunlight, and the dark container is the rich bock copper (tone 40,
//   not 30), since the generated tone-30 amber looked olive brown.
// - Secondary: soft lager straw (#6E5C3B, HCT hue 83, chroma 18). Its low chroma keeps
//   tonal buttons and selections calm next to the primary.
// - Tertiary: dry-hop sage (#566426, HCT hue 123, chroma 34). Green is the one beer hue
//   that is neither amber nor red, so tertiary accents never look like the primary or
//   like an error.
// - Neutrals: warm foam (light) and stout (dark). The background is the same color as the
//   surface, so screens match their top bars and panels.
// - Error: kriek cherry (#8B1E3F, HCT hue 7, tone 31). Its hue leans to crimson and it sits
//   nine tones below bock, so the two stay apart even in daylight.
//
// Each seed gives a tonal palette, and the roles not named above use the Material 3
// baseline tone for them. Every value other than the named beers is a literal: after
// changing a beer, generate its palette's other tones again.
//
// palette.test.ts checks that every content color reaches WCAG AA contrast (4.5:1) on
// its background, and the relations between the two schemes described above.

/**
 * The colors of one scheme (light or dark), by role. The roles are those of Material 3,
 * which Roadbook Navigator uses: each `onX` color is the content (text, icons) drawn on `X`.
 * Every value is a `#RRGGBB` hex color.
 */
export interface ColorScheme {
  readonly primary: string;
  readonly onPrimary: string;
  readonly primaryContainer: string;
  readonly onPrimaryContainer: string;
  readonly inversePrimary: string;
  readonly secondary: string;
  readonly onSecondary: string;
  readonly secondaryContainer: string;
  readonly onSecondaryContainer: string;
  readonly tertiary: string;
  readonly onTertiary: string;
  readonly tertiaryContainer: string;
  readonly onTertiaryContainer: string;
  readonly background: string;
  readonly onBackground: string;
  readonly surface: string;
  readonly onSurface: string;
  readonly surfaceVariant: string;
  readonly onSurfaceVariant: string;
  readonly surfaceTint: string;
  readonly inverseSurface: string;
  readonly inverseOnSurface: string;
  readonly error: string;
  readonly onError: string;
  readonly errorContainer: string;
  readonly onErrorContainer: string;
  readonly outline: string;
  readonly outlineVariant: string;
  readonly scrim: string;
  readonly surfaceBright: string;
  readonly surfaceDim: string;
  readonly surfaceContainerLowest: string;
  readonly surfaceContainerLow: string;
  readonly surfaceContainer: string;
  readonly surfaceContainerHigh: string;
  readonly surfaceContainerHighest: string;
  readonly primaryFixed: string;
  readonly primaryFixedDim: string;
  readonly onPrimaryFixed: string;
  readonly onPrimaryFixedVariant: string;
  readonly secondaryFixed: string;
  readonly secondaryFixedDim: string;
  readonly onSecondaryFixed: string;
  readonly onSecondaryFixedVariant: string;
  readonly tertiaryFixed: string;
  readonly tertiaryFixedDim: string;
  readonly onTertiaryFixed: string;
  readonly onTertiaryFixedVariant: string;
}

/** Bock (SRM 18): the light primary and the dark primary container. Takes foam content. */
const BOCK = '#A63E00';
/** Tripel (SRM 6): the dark primary and the light primary container. Takes stout content. */
const TRIPEL = '#F8A600';
/** Lager straw: the light secondary. Takes foam content. */
const STRAW = '#6E5C3B';
/** Pale lager straw (straw at tone 80): the dark secondary. Takes stout content. */
const PALE_STRAW = '#D8C4A0';
/** Dry-hop sage: the light tertiary. Takes foam content. */
const SAGE = '#566426';
/** Pale dry-hop sage (sage at tone 80): the dark tertiary. Takes stout content. */
const PALE_SAGE = '#BCCE8D';
/** Kriek cherry: the light error. Takes foam content. */
const KRIEK = '#8B1E3F';
/** Pale kriek cherry (kriek at tone 80): the dark error. */
const PALE_KRIEK = '#FFB2BE';
/** Foam: the light surface and background, and the content color on the dark brand colors. */
const FOAM = '#FFF8F3';
/** Stout: the dark surface and background, and the content color on the light brand colors. */
const STOUT = '#18120D';

/** Light scheme: bock copper and tripel gold, soft straw and dry-hop sage on foam. */
export const LIGHT_COLOR_SCHEME: ColorScheme = {
  primary: BOCK,
  onPrimary: FOAM,
  primaryContainer: TRIPEL,
  onPrimaryContainer: STOUT,
  inversePrimary: TRIPEL,
  secondary: STRAW,
  onSecondary: FOAM,
  secondaryContainer: '#F5E0BB',
  onSecondaryContainer: '#271900',
  tertiary: SAGE,
  onTertiary: FOAM,
  tertiaryContainer: '#D8EAA8',
  onTertiaryContainer: '#181E00',
  background: FOAM,
  onBackground: '#211A17',
  surface: FOAM,
  onSurface: '#211A17',
  surfaceVariant: '#F2DFD7',
  onSurfaceVariant: '#53433D',
  surfaceTint: BOCK,
  inverseSurface: '#362F2C',
  inverseOnSurface: '#F9EFEB',
  error: KRIEK,
  onError: FOAM,
  errorContainer: '#FFD9DF',
  onErrorContainer: '#3F0015',
  outline: '#85736D',
  outlineVariant: '#D6C3BB',
  scrim: '#000000',
  surfaceBright: FOAM,
  surfaceDim: '#E2D8D4',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#FCF2EE',
  surfaceContainer: '#F6ECE8',
  surfaceContainerHigh: '#F0E6E2',
  surfaceContainerHighest: '#EAE0DD',
  primaryFixed: '#FFDCC6',
  primaryFixedDim: '#FFB689',
  onPrimaryFixed: '#311300',
  onPrimaryFixedVariant: '#733600',
  secondaryFixed: '#F5E0BB',
  secondaryFixedDim: PALE_STRAW,
  onSecondaryFixed: '#271900',
  onSecondaryFixedVariant: '#554424',
  tertiaryFixed: '#D8EAA8',
  tertiaryFixedDim: PALE_SAGE,
  onTertiaryFixed: '#181E00',
  onTertiaryFixedVariant: '#3F4C09',
};

/** Dark scheme: tripel gold and bock copper, straw and dry-hop sage on stout. */
export const DARK_COLOR_SCHEME: ColorScheme = {
  primary: TRIPEL,
  onPrimary: STOUT,
  primaryContainer: BOCK,
  onPrimaryContainer: FOAM,
  inversePrimary: BOCK,
  secondary: PALE_STRAW,
  onSecondary: STOUT,
  secondaryContainer: '#554424',
  onSecondaryContainer: '#F5E0BB',
  tertiary: PALE_SAGE,
  onTertiary: STOUT,
  tertiaryContainer: '#3F4C09',
  onTertiaryContainer: '#D8EAA8',
  background: STOUT,
  onBackground: '#E8E2DA',
  surface: STOUT,
  onSurface: '#E8E2DA',
  surfaceVariant: '#4F4539',
  onSurfaceVariant: '#D0C5B6',
  surfaceTint: TRIPEL,
  inverseSurface: '#E8E2DA',
  inverseOnSurface: '#34302A',
  error: PALE_KRIEK,
  onError: '#660027',
  errorContainer: '#871A3C',
  onErrorContainer: '#FFD9DF',
  outline: '#9A8F81',
  outlineVariant: '#4F4539',
  scrim: '#000000',
  surfaceBright: '#3D3833',
  surfaceDim: STOUT,
  surfaceContainerLowest: '#110E09',
  surfaceContainerLow: '#1F1B16',
  surfaceContainer: '#231F19',
  surfaceContainerHigh: '#2E2924',
  surfaceContainerHighest: '#39342E',
  primaryFixed: '#FFDCC6',
  primaryFixedDim: '#FFB689',
  onPrimaryFixed: '#311300',
  onPrimaryFixedVariant: '#733600',
  secondaryFixed: '#F5E0BB',
  secondaryFixedDim: PALE_STRAW,
  onSecondaryFixed: '#271900',
  onSecondaryFixedVariant: '#554424',
  tertiaryFixed: '#D8EAA8',
  tertiaryFixedDim: PALE_SAGE,
  onTertiaryFixed: '#181E00',
  onTertiaryFixedVariant: '#3F4C09',
};

/**
 * Selects the color scheme for the requested mode.
 *
 * @param dark - `true` for the dark (stout) scheme, `false` for the light (foam) one.
 * @returns {@link DARK_COLOR_SCHEME} or {@link LIGHT_COLOR_SCHEME}.
 */
export function colorScheme(dark: boolean): ColorScheme {
  return dark ? DARK_COLOR_SCHEME : LIGHT_COLOR_SCHEME;
}
