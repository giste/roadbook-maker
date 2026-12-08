// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { act, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { App } from './app';
import { FakeMapLibreMap, FakeMarker } from './test/fake-maplibre';
import { renderWithProviders } from './test/render';
import { DEFAULT_BASE_MAP } from './ui/map/base-maps';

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
      map?.fire('click', { lngLat: { wrap: () => ({ lng: -3.7, lat: 40.4 }) } });
    });
    act(() => {
      map?.fire('click', { lngLat: { wrap: () => ({ lng: -3.6, lat: 40.5 }) } });
    });

    expect(FakeMarker.placed().map((marker) => marker.lngLat)).toEqual([
      [-3.7, 40.4],
      [-3.6, 40.5],
    ]);
  });

  it('has a settings button in the title bar', () => {
    renderWithProviders(<App />);

    expect(screen.getByRole('button', { name: 'Open settings' })).toBeInTheDocument();
  });
});
