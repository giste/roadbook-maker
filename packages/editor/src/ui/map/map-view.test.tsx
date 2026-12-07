// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { screen } from '@testing-library/react';
import type { LngLatBoundsLike } from 'maplibre-gl';
import { describe, expect, it } from 'vitest';

import { FakeMapLibreMap, FakeNavigationControl } from '../../test/fake-maplibre';
import { renderWithProviders } from '../../test/render';
import { DEFAULT_BASE_MAP } from './base-maps';
import { MapView } from './map-view';

const BOUNDS: LngLatBoundsLike = [
  [-10, 35],
  [5, 44],
];

describe('MapView', () => {
  it('creates a map in its container with the base map style and the initial bounds', () => {
    renderWithProviders(<MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} />);

    expect(FakeMapLibreMap.instances).toHaveLength(1);
    const options = FakeMapLibreMap.instances[0]?.options;
    expect(options?.container).toBe(screen.getByTestId('map-view'));
    expect(options?.style).toBe(DEFAULT_BASE_MAP.styleUrl);
    expect(options?.bounds).toBe(BOUNDS);
  });

  it('adds the navigation control at the top right', () => {
    renderWithProviders(<MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} />);

    const controls = FakeMapLibreMap.instances[0]?.controls;
    expect(controls).toHaveLength(1);
    expect(controls?.[0]?.control).toBeInstanceOf(FakeNavigationControl);
    expect(controls?.[0]?.position).toBe('top-right');
  });

  it('gives MapLibre its texts in the app language', () => {
    renderWithProviders(<MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} />, {
      locale: 'es',
    });

    expect(FakeMapLibreMap.instances[0]?.options.locale).toMatchObject({
      'Map.Title': 'Mapa',
      'NavigationControl.ZoomIn': 'Acercar',
      'NavigationControl.ZoomOut': 'Alejar',
    });
  });

  it('keeps the same map when it renders again with the same props', () => {
    const { rerender } = renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} />,
    );

    rerender(<MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} />);

    expect(FakeMapLibreMap.instances).toHaveLength(1);
  });

  it('removes the map when it unmounts', () => {
    const { unmount } = renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} />,
    );

    unmount();

    expect(FakeMapLibreMap.instances[0]?.removed).toBe(true);
  });

  it('logs the errors that MapLibre reports', () => {
    const { logger } = renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} />,
    );
    const failure = new Error('Style not found');

    FakeMapLibreMap.instances[0]?.fire('error', { error: failure });

    expect(logger.entries).toEqual([{ level: 'error', message: 'Map error', details: [failure] }]);
  });
});
