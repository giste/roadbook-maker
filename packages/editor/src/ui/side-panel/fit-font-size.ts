// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * The width of a digit, as a share of the font size: a little more than most fonts' tabular
 * digits, bold included, so the text always fits.
 */
const DIGIT_WIDTH = 0.6;

/** The width of any other character (the decimal separator, for example), as above. */
const OTHER_WIDTH = 0.35;

/** The height of a line, as a share of the font size: about a font's own line height. */
export const FIT_LINE_HEIGHT = 1.15;

/**
 * The largest font size, in pixels, at which `text` fits a box of `width` by `height` pixels on
 * one line, as Roadbook Navigator's `AutoSizeText` makes distances as large as their box allows,
 * to read them at a glance. The text's width is estimated from its characters, for digits of
 * equal width (tabular figures), so it needs no measuring in the browser.
 */
export function fitFontSize(text: string, width: number, height: number): number {
  const digits = text.match(/\d/g)?.length ?? 0;
  const ems = digits * DIGIT_WIDTH + (text.length - digits) * OTHER_WIDTH;
  const byHeight = height / FIT_LINE_HEIGHT;
  return ems === 0 ? byHeight : Math.min(byHeight, width / ems);
}
