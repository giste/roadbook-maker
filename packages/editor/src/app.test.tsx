// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { act, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { App } from './app';
import { FakeMapLibreMap, FakeMarker } from './test/fake-maplibre';
import { renderWithProviders } from './test/render';
import { DEFAULT_BASE_MAP } from './ui/map/base-maps';

/** A fake MapLibre `LngLat` that is already in range. */
function lngLat(lng: number, lat: number) {
  return { lng, lat, wrap: () => ({ lng, lat }) };
}

/** A MapLibre click on the map itself (its canvas), at `lng`, `lat`. */
function clickEvent(lng: number, lat: number) {
  return { lngLat: lngLat(lng, lat), originalEvent: { target: document.createElement('canvas') } };
}

describe('App', () => {
  it('shows the app name as the main heading', () => {
    renderWithProviders(<App />);

    expect(screen.getByRole('heading', { name: 'Roadbook Maker' })).toBeInTheDocument();
  });

  it('shows a map with the default base map', () => {
    renderWithProviders(<App />);

    expect(screen.getByTestId('map-view')).toBeInTheDocument();
    expect(FakeMapLibreMap.instances[0]?.options.style).toBe(DEFAULT_BASE_MAP.styleUrl);
  });

  it('adds a marker where the user clicks the map', () => {
    renderWithProviders(<App />);
    const map = FakeMapLibreMap.instances[0];
    // Loading and clicking update React state, so they go inside act().
    act(() => {
      map?.fire('load', {});
    });

    act(() => {
      map?.fire('click', clickEvent(-3.7, 40.4));
    });
    act(() => {
      map?.fire('click', clickEvent(-3.6, 40.5));
    });

    expect(FakeMarker.placed().map((marker) => marker.lngLat)).toEqual([
      [-3.7, 40.4],
      [-3.6, 40.5],
    ]);
  });

  it('moves a control point when its marker is dropped', () => {
    renderWithProviders(<App />);
    const map = FakeMapLibreMap.instances[0];
    act(() => {
      map?.fire('load', {});
    });
    act(() => {
      map?.fire('click', clickEvent(-3.7, 40.4));
    });

    act(() => {
      FakeMarker.placed()[0]?.drop(lngLat(-4.0, 39.9));
    });

    expect(FakeMarker.placed().map((marker) => marker.lngLat)).toEqual([[-4.0, 39.9]]);
  });

  it('has a settings button in the title bar', () => {
    renderWithProviders(<App />);

    expect(screen.getByRole('button', { name: 'Open settings' })).toBeInTheDocument();
  });
});
