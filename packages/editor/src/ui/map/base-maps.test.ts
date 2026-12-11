// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { BASE_MAPS, type BaseMap, DEFAULT_BASE_MAP, getBaseMap, styleUrlFor } from './base-maps';

describe('BASE_MAPS', () => {
  it('has a unique id for every base map', () => {
    const ids = BASE_MAPS.map((baseMap) => baseMap.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it('includes the default base map', () => {
    expect(BASE_MAPS).toContain(DEFAULT_BASE_MAP);
  });

  it('loads every style over HTTPS', () => {
    for (const baseMap of BASE_MAPS) {
      expect(baseMap.styleUrl).toMatch(/^https:\/\//);
      if (baseMap.darkStyleUrl !== undefined) {
        expect(baseMap.darkStyleUrl).toMatch(/^https:\/\//);
      }
    }
  });

  it('has a dark style for the default base map', () => {
    expect(DEFAULT_BASE_MAP.darkStyleUrl).toBe('https://tiles.openfreemap.org/styles/fiord');
  });
});

describe('getBaseMap', () => {
  it('returns the base map with the given id', () => {
    expect(getBaseMap('openfreemap-liberty').name).toBe('OpenFreeMap Liberty');
  });

  it('returns the default base map when the id is unknown', () => {
    expect(getBaseMap('removed-map')).toBe(DEFAULT_BASE_MAP);
  });
});

describe('styleUrlFor', () => {
  /** A base map with no dark style. */
  const lightOnly: BaseMap = {
    id: 'light-only',
    name: 'Light only',
    type: 'vector',
    styleUrl: 'https://example.com/light',
  };
  /** A base map with a dark style. */
  const withDark: BaseMap = { ...lightOnly, darkStyleUrl: 'https://example.com/dark' };

  it('gives the style in the light scheme', () => {
    expect(styleUrlFor(withDark, 'light')).toBe('https://example.com/light');
  });

  it('gives the dark style in the dark scheme', () => {
    expect(styleUrlFor(withDark, 'dark')).toBe('https://example.com/dark');
  });

  it('gives the style in the dark scheme when there is no dark style', () => {
    expect(styleUrlFor(lightOnly, 'dark')).toBe('https://example.com/light');
  });
});
