// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * Ten-shade scales of the beer colors, from lightest to darkest.
 *
 * UI libraries such as Mantine need ten shades per color (hover, light and outline
 * variants), but the palette has only a few tones per beer. Each scale keeps the
 * palette's own colors at the tones the palette defines, and fills the gaps with the
 * HCT tonal palette of the beer from Google's Material color utilities. Tripel has no
 * tones in the palette, so all its shades are generated.
 *
 * `shades.test.ts` checks every shade against the palette or the library.
 */

/** The HCT tone of each shade: 95 is almost white, 10 almost black. */
export const SHADE_TONES = [95, 90, 80, 70, 60, 50, 40, 30, 20, 10] as const;

/** Ten `#RRGGBB` colors, one per tone of {@link SHADE_TONES}. */
export type Shades = readonly [
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
];

/** Bock amber. */
export const BOCK_SHADES: Shades = [
  '#FFEDE7',
  '#FFDCC6',
  '#FFB689',
  '#FF8C58',
  '#E76D33',
  '#C5541B',
  '#A63E00',
  '#733600',
  '#581D00',
  '#311300',
];

/** Tripel gold. */
export const TRIPEL_SHADES: Shades = [
  '#FFEEDC',
  '#FFDDB3',
  '#FFB950',
  '#E89B00',
  '#C58300',
  '#A36C00',
  '#825500',
  '#633F00',
  '#452B00',
  '#291800',
];

/** Lager straw. */
export const STRAW_SHADES: Shades = [
  '#FFEFD6',
  '#F5E0BB',
  '#D8C4A0',
  '#BFA882',
  '#A38E69',
  '#887451',
  '#6E5C3B',
  '#554424',
  '#3D2E11',
  '#271900',
];

/** Dry-hop sage. */
export const SAGE_SHADES: Shades = [
  '#E8F9AA',
  '#D8EAA8',
  '#BCCE8D',
  '#A2B26B',
  '#889753',
  '#6E7D3C',
  '#566426',
  '#3F4C09',
  '#293500',
  '#181E00',
];

/** Kriek cherry. */
export const KRIEK_SHADES: Shades = [
  '#FFECEE',
  '#FFD9DF',
  '#FFB2BE',
  '#FF869F',
  '#E76684',
  '#C74D6B',
  '#A73453',
  '#871A3C',
  '#660027',
  '#3F0015',
];
