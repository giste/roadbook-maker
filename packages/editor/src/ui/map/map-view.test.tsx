// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { screen } from '@testing-library/react';
import type { LngLatBoundsLike } from 'maplibre-gl';
import { describe, expect, it, vi } from 'vitest';

import { FakeMapLibreMap, FakeNavigationControl } from '../../test/fake-maplibre';
import { renderWithProviders } from '../../test/render';
import { DEFAULT_BASE_MAP } from './base-maps';
import { MapView } from './map-view';

const BOUNDS: LngLatBoundsLike = [
  [-10, 35],
  [5, 44],
];

/**
 * A MapLibre click event at `lngLat`. `wrap()` returns `wrapped`, the position MapLibre
 * would bring the longitude back to (the same one by default).
 */
function clickEvent(lngLat: { lng: number; lat: number }, wrapped = lngLat) {
  return { lngLat: { ...lngLat, wrap: () => wrapped } };
}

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

  it('calls onMapClick with the clicked position', () => {
    const onMapClick = vi.fn();
    renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} onMapClick={onMapClick} />,
    );

    FakeMapLibreMap.instances[0]?.fire('click', clickEvent({ lng: -3.7, lat: 40.4 }));

    expect(onMapClick).toHaveBeenCalledWith({ lon: -3.7, lat: 40.4 });
  });

  it('wraps the longitude of a click past the antimeridian', () => {
    const onMapClick = vi.fn();
    renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} onMapClick={onMapClick} />,
    );

    FakeMapLibreMap.instances[0]?.fire(
      'click',
      clickEvent({ lng: 356.3, lat: 40.4 }, { lng: -3.7, lat: 40.4 }),
    );

    expect(onMapClick).toHaveBeenCalledWith({ lon: -3.7, lat: 40.4 });
  });

  it('uses the latest onMapClick without creating the map again', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} onMapClick={first} />,
    );

    rerender(<MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} onMapClick={second} />);
    FakeMapLibreMap.instances[0]?.fire('click', clickEvent({ lng: -3.7, lat: 40.4 }));

    expect(FakeMapLibreMap.instances).toHaveLength(1);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
  });

  it('ignores a click when there is no onMapClick', () => {
    renderWithProviders(<MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} />);

    expect(() => {
      FakeMapLibreMap.instances[0]?.fire('click', clickEvent({ lng: -3.7, lat: 40.4 }));
    }).not.toThrow();
  });

  it('logs a click outside valid coordinates and does not call onMapClick', () => {
    const onMapClick = vi.fn();
    const { logger } = renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} onMapClick={onMapClick} />,
    );

    FakeMapLibreMap.instances[0]?.fire('click', clickEvent({ lng: 0, lat: 95 }));

    expect(onMapClick).not.toHaveBeenCalled();
    expect(logger.entries).toEqual([
      {
        level: 'error',
        message: 'Map click outside valid coordinates',
        details: [{ lng: 0, lat: 95 }],
      },
    ]);
  });
});
