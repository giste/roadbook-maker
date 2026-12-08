// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { KRIEK_SHADES } from '@giste/theme';
import { act, fireEvent, screen } from '@testing-library/react';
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

/**
 * Renders the App, loads its map and clicks it at each `[lng, lat]`, adding a control
 * point at each one.
 */
function renderWithPoints(...positions: [number, number][]) {
  const result = renderWithProviders(<App />);
  const map = FakeMapLibreMap.instances[0];
  act(() => {
    map?.fire('load', {});
  });
  for (const [lng, lat] of positions) {
    act(() => {
      map?.fire('click', clickEvent(lng, lat));
    });
  }
  return { ...result, map };
}

/** The color of each placed marker; `undefined` is MapLibre's default. */
const markerColors = () => FakeMarker.placed().map((marker) => marker.options.color);

/** Clicks the placed marker at `index`. It updates React state, so it goes inside act(). */
function clickMarker(index: number) {
  act(() => {
    FakeMarker.placed()[index]?.click();
  });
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

  it('selects the point of a clicked marker', () => {
    renderWithPoints([-3.7, 40.4], [-3.6, 40.5]);

    clickMarker(1);

    expect(markerColors()).toEqual([undefined, KRIEK_SHADES[6]]);
  });

  it('selects another point when its marker is clicked', () => {
    renderWithPoints([-3.7, 40.4], [-3.6, 40.5]);
    clickMarker(1);

    clickMarker(0);

    expect(markerColors()).toEqual([KRIEK_SHADES[6], undefined]);
  });

  it('clears the selection when the selected marker is clicked again', () => {
    renderWithPoints([-3.7, 40.4]);
    clickMarker(0);

    clickMarker(0);

    expect(markerColors()).toEqual([undefined]);
  });

  it('clears the selection when Escape is pressed', () => {
    renderWithPoints([-3.7, 40.4]);
    clickMarker(0);

    fireEvent.keyDown(document.documentElement, { key: 'Escape' });

    expect(markerColors()).toEqual([undefined]);
  });

  it('adds a point and clears the selection when the map is clicked', () => {
    const { map } = renderWithPoints([-3.7, 40.4]);
    clickMarker(0);

    act(() => {
      map?.fire('click', clickEvent(-3.6, 40.5));
    });

    expect(markerColors()).toEqual([undefined, undefined]);
  });

  it('keeps the selection when a marker is dragged', () => {
    renderWithPoints([-3.7, 40.4]);
    clickMarker(0);

    act(() => {
      FakeMarker.placed()[0]?.drop(lngLat(-4.0, 39.9));
    });

    expect(markerColors()).toEqual([KRIEK_SHADES[6]]);
  });

  it('shows the selected point in the side panel', () => {
    renderWithPoints([-3.7, 40.4], [-3.6, 40.5]);

    clickMarker(0);

    expect(screen.getByRole('heading', { name: 'Control point 1 of 2' })).toBeInTheDocument();
  });

  it('removes the selected point with the side panel button', () => {
    renderWithPoints([-3.7, 40.4], [-3.6, 40.5]);
    clickMarker(0);

    fireEvent.click(screen.getByRole('button', { name: 'Remove point' }));

    expect(FakeMarker.placed().map((marker) => marker.lngLat)).toEqual([[-3.6, 40.5]]);
    expect(screen.getByText('Click the map to add a control point.')).toBeInTheDocument();
  });

  it.each(['Delete', 'Backspace'])('removes the selected point with %s', (key) => {
    renderWithPoints([-3.7, 40.4], [-3.6, 40.5]);
    clickMarker(1);

    fireEvent.keyDown(document.documentElement, { key });

    expect(FakeMarker.placed().map((marker) => marker.lngLat)).toEqual([[-3.7, 40.4]]);
  });

  it('removes nothing with Delete when nothing is selected', () => {
    renderWithPoints([-3.7, 40.4]);

    fireEvent.keyDown(document.documentElement, { key: 'Delete' });

    expect(FakeMarker.placed()).toHaveLength(1);
  });

  it('clears the selection with the side panel close button', () => {
    renderWithPoints([-3.7, 40.4]);
    clickMarker(0);

    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));

    expect(markerColors()).toEqual([undefined]);
  });

  it('has a settings button in the title bar', () => {
    renderWithProviders(<App />);

    expect(screen.getByRole('button', { name: 'Open settings' })).toBeInTheDocument();
  });
});
