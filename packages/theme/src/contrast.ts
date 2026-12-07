// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * The relative luminance of a color, as WCAG defines it: from 0 (black) to 1 (white).
 *
 * @param hex - A `#RRGGBB` color.
 * @returns The luminance of the color.
 * @throws Error if `hex` is not a `#RRGGBB` color: the palette is code, so it is a
 *   programming error.
 */
export function relativeLuminance(hex: string): number {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (match === null) {
    throw new Error(`Not a #RRGGBB color: ${hex}`);
  }
  const [red, green, blue] = match.slice(1).map((channel) => linearize(parseInt(channel, 16)));
  return 0.2126 * (red ?? 0) + 0.7152 * (green ?? 0) + 0.0722 * (blue ?? 0);
}

/**
 * The contrast ratio between two colors, as WCAG defines it: from 1 (same luminance) to 21
 * (black on white). Text needs at least 4.5 to meet WCAG AA.
 *
 * @param first - A `#RRGGBB` color.
 * @param second - Another `#RRGGBB` color. The order does not matter.
 * @returns `(lighter + 0.05) / (darker + 0.05)`, using their relative luminances.
 */
export function contrastRatio(first: string, second: string): number {
  const a = relativeLuminance(first);
  const b = relativeLuminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** Converts an sRGB channel (0–255) to linear light (0–1), undoing the gamma curve. */
function linearize(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}
