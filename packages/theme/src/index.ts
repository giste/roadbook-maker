// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * Public API of `@giste/theme`: the Giste beer palette as framework-neutral color tokens,
 * and WCAG contrast helpers.
 *
 * @packageDocumentation
 */

export { contrastRatio, relativeLuminance } from './contrast';
export { type ColorScheme, colorScheme, DARK_COLOR_SCHEME, LIGHT_COLOR_SCHEME } from './palette';
export {
  BOCK_SHADES,
  KRIEK_SHADES,
  SAGE_SHADES,
  SHADE_TONES,
  type Shades,
  STRAW_SHADES,
  TRIPEL_SHADES,
} from './shades';
