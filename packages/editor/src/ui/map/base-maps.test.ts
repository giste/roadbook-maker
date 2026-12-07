// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { BASE_MAPS, DEFAULT_BASE_MAP, getBaseMap } from './base-maps';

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
    }
  });
});

describe('getBaseMap', () => {
  it('returns the base map with the given id', () => {
    expect(getBaseMap('openfreemap-positron').name).toBe('OpenFreeMap Positron');
  });

  it('returns the default base map when the id is unknown', () => {
    expect(getBaseMap('removed-map')).toBe(DEFAULT_BASE_MAP);
  });
});
