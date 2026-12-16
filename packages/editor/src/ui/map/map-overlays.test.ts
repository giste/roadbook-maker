// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { DARK_COLOR_SCHEME, LIGHT_COLOR_SCHEME } from '@giste/theme';
import { geoPoint, type GeoPoint } from '@roadbook-maker/core';
import { describe, expect, it } from 'vitest';

import { linesData, overlayColors, pointsData, pointsDataWithMoved } from './map-overlays';
import type { MapPoint } from './map-types';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const POINTS: readonly MapPoint[] = [
  { id: 'p1', position: at(-3.7, 40.4) },
  { id: 'p2', position: at(-3.6, 40.5), emphasized: true, variant: 'attention' },
];

describe('linesData', () => {
  it('makes a GeoJSON line per line, with [lon, lat] positions and its id as a property', () => {
    const data = linesData([{ id: 'l1', coordinates: [at(-3.7, 40.4), at(-3.6, 40.5)] }]);

    expect(data.features).toEqual([
      {
        type: 'Feature',
        id: 'l1',
        properties: { id: 'l1', dashed: false },
        geometry: {
          type: 'LineString',
          coordinates: [
            [-3.7, 40.4],
            [-3.6, 40.5],
          ],
        },
      },
    ]);
  });

  it('marks a dashed line', () => {
    const data = linesData([{ id: 'l1', coordinates: [], dashed: true }]);

    expect(data.features[0]?.properties.dashed).toBe(true);
  });
});

describe('pointsData', () => {
  it('makes a GeoJSON point per point, with its id, emphasis and variant as properties', () => {
    const data = pointsData(POINTS, undefined);

    expect(data.features.map((feature) => feature.properties)).toEqual([
      { id: 'p1', selected: false, emphasized: false, variant: 'none' },
      { id: 'p2', selected: false, emphasized: true, variant: 'attention' },
    ]);
    expect(data.features[0]?.geometry.coordinates).toEqual([-3.7, 40.4]);
  });

  it('marks only the selected point', () => {
    const data = pointsData(POINTS, 'p2');

    expect(data.features.map((feature) => feature.properties.selected)).toEqual([false, true]);
  });
});

describe('pointsDataWithMoved', () => {
  it('draws the dragged point at its new position, and the others where they are', () => {
    const data = pointsDataWithMoved(POINTS, undefined, 'p1', { lng: -3.65, lat: 40.45 });

    expect(data.features.map((feature) => feature.geometry.coordinates)).toEqual([
      [-3.65, 40.45],
      [-3.6, 40.5],
    ]);
  });
});

describe('overlayColors', () => {
  it('takes the colors from the palette of the map color scheme', () => {
    expect(overlayColors('light')).toEqual({
      line: LIGHT_COLOR_SCHEME.primary,
      casing: LIGHT_COLOR_SCHEME.onSurface,
      onLine: LIGHT_COLOR_SCHEME.onPrimary,
      selection: LIGHT_COLOR_SCHEME.primaryContainer,
      attention: LIGHT_COLOR_SCHEME.secondary,
    });
    expect(overlayColors('dark').line).toBe(DARK_COLOR_SCHEME.primary);
  });
});
