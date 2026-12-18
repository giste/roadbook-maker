// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { comesSoonAfterPrevious } from './short-distance';

describe('comesSoonAfterPrevious', () => {
  it('is true closer than the short distance, and at it', () => {
    expect(comesSoonAfterPrevious(10, 250)).toBe(true);
    expect(comesSoonAfterPrevious(240, 250)).toBe(true);
    expect(comesSoonAfterPrevious(250, 250)).toBe(true);
  });

  it('is false beyond the short distance', () => {
    expect(comesSoonAfterPrevious(260, 250)).toBe(false);
    expect(comesSoonAfterPrevious(1200, 250)).toBe(false);
  });

  it('is false for the first waypoint, 0 m from no previous one', () => {
    expect(comesSoonAfterPrevious(0, 250)).toBe(false);
  });

  it('is false while the distance is being calculated', () => {
    expect(comesSoonAfterPrevious(undefined, 250)).toBe(false);
  });
});
