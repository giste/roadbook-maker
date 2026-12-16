// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { createMarkerElement, isOnMarker } from './use-map-markers';

describe('createMarkerElement', () => {
  it('is a plain circle with its label', () => {
    const element = createMarkerElement('3', false, false, undefined);

    expect([...element.classList]).toEqual(['map-marker']);
    expect(element.textContent).toBe('3');
  });

  it('adds the classes of a selected, emphasized marker in its variant', () => {
    const element = createMarkerElement('1', true, true, 'attention');

    expect([...element.classList]).toEqual([
      'map-marker',
      'map-marker--selected',
      'map-marker--emphasized',
      'map-marker--attention',
    ]);
  });

  it('ignores the variant of a marker that is not emphasized', () => {
    const element = createMarkerElement(undefined, false, false, 'tentative');

    expect([...element.classList]).toEqual(['map-marker']);
    expect(element.textContent).toBe('');
  });
});

describe('isOnMarker', () => {
  it('is true for an element inside a marker', () => {
    const marker = document.createElement('div');
    marker.classList.add('maplibregl-marker');
    const inner = document.createElement('span');
    marker.append(inner);

    expect(isOnMarker(inner)).toBe(true);
  });

  it('is false for an element elsewhere, or no target', () => {
    expect(isOnMarker(document.createElement('canvas'))).toBe(false);
    expect(isOnMarker(null)).toBe(false);
  });
});
