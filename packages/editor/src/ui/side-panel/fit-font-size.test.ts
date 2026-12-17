// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { FIT_LINE_HEIGHT, fitFontSize } from './fit-font-size';

describe('fitFontSize', () => {
  it('fills the height of a wide box', () => {
    expect(fitFontSize('1.23', 1000, 23)).toBeCloseTo(23 / FIT_LINE_HEIGHT);
  });

  it('fits the width of a narrow box, counting digits wider than separators', () => {
    // 3 digits of 0.6 and a separator of 0.35: 2.15 em.
    expect(fitFontSize('1.23', 43, 1000)).toBeCloseTo(20);
  });

  it('is smaller for a longer text in the same box', () => {
    expect(fitFontSize('123.45', 100, 100)).toBeLessThan(fitFontSize('1.23', 100, 100));
  });
});
