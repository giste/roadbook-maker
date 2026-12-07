// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { contrastRatio, relativeLuminance } from './contrast';

describe('relativeLuminance', () => {
  it.each([
    { hex: '#000000', expected: 0 },
    { hex: '#FFFFFF', expected: 1 },
    { hex: '#ff0000', expected: 0.2126 },
  ])('of $hex is $expected', ({ hex, expected }) => {
    expect(relativeLuminance(hex)).toBeCloseTo(expected, 4);
  });

  it.each(['FFFFFF', '#FFF', '#GGGGGG', '#FFFFFFFF'])('throws for %s', (hex) => {
    expect(() => relativeLuminance(hex)).toThrow(`Not a #RRGGBB color: ${hex}`);
  });
});

describe('contrastRatio', () => {
  it('is 21 for black on white', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 4);
  });

  it('is 1 for a color on itself', () => {
    expect(contrastRatio('#A63E00', '#A63E00')).toBe(1);
  });

  it('does not depend on the order of the colors', () => {
    expect(contrastRatio('#FFFFFF', '#777777')).toBe(contrastRatio('#777777', '#FFFFFF'));
  });

  // A well-known reference: #777777 on white is just below WCAG AA (WebAIM: 4.48:1).
  it('matches the published ratio of #777777 on white', () => {
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
  });
});
