// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { act, fireEvent, screen, within } from '@testing-library/react';
import {
  defaultTulip,
  err,
  geoPoint,
  type GeoPoint,
  ok,
  serializeRoute,
  waypointDetails,
} from '@roadbook-maker/core';
import Konva from 'konva';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { App } from './app';
import { createRouteStore } from './state/route-store';
import { FakeApiKeyStorage } from './test/fake-api-key-storage';
import { FakeMapLibreMap, FakeMarker } from './test/fake-maplibre';
import { createSettingsStore } from './state/settings-store';
import { FakeSettingsStorage } from './test/fake-settings-storage';
import { renderWithProviders } from './test/render';
import { ROUTE_DEBOUNCE_MS } from './ui/route/use-segment-routing';
import { DEFAULT_BASE_MAP } from './ui/map/base-maps';
import { MAP_CLICK_DELAY_MS } from './ui/map/use-map-interactions';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

/** A fake MapLibre `LngLat` that is already in range. */
function lngLat(lng: number, lat: number) {
  return { lng, lat, wrap: () => ({ lng, lat }) };
}

/** A MapLibre click on the map itself (its canvas), at `lng`, `lat`. */
function clickEvent(lng: number, lat: number) {
  return {
    lngLat: lngLat(lng, lat),
    point: { x: 100, y: 100 },
    originalEvent: { target: document.createElement('canvas') },
  };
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
      vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
    });
  }
  return { ...result, map };
}

/** Whether each placed marker is drawn as selected. */
const selectedFlags = () =>
  FakeMarker.placed().map(
    (marker) => marker.options.element?.classList.contains('map-marker--selected') ?? false,
  );

/** Whether each placed marker is drawn as emphasized. */
const emphasizedFlags = () =>
  FakeMarker.placed().map(
    (marker) => marker.options.element?.classList.contains('map-marker--emphasized') ?? false,
  );

/** Clicks the placed marker at `index`. It updates React state, so it goes inside act(). */
function clickMarker(index: number) {
  act(() => {
    FakeMarker.placed()[index]?.click();
  });
}

describe('App', () => {
  // Map clicks are reported after MAP_CLICK_DELAY_MS, so the tests move a fake clock. It
  // also runs on its own, so animations and waits still end.
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the app name as the main heading', () => {
    renderWithProviders(<App />);

    expect(screen.getByRole('heading', { name: 'Roadbook Maker' })).toBeInTheDocument();
  });

  it('shows a map with the default base map', () => {
    renderWithProviders(<App />);

    expect(screen.getByTestId('map-view')).toBeInTheDocument();
    expect(FakeMapLibreMap.instances[0]?.options.style).toBe(DEFAULT_BASE_MAP.styleUrl);
  });

  it('draws the map dark when the map theme follows a dark app', () => {
    const settingsStore = createSettingsStore(
      new FakeSettingsStorage({ colorScheme: 'dark', mapTheme: 'app' }),
    );
    renderWithProviders(<App />, { settingsStore });

    expect(FakeMapLibreMap.instances[0]?.options.style).toBe(DEFAULT_BASE_MAP.darkStyleUrl);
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
      vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
    });
    act(() => {
      map?.fire('click', clickEvent(-3.6, 40.5));
      vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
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
      vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
    });

    act(() => {
      FakeMarker.placed()[0]?.drop(lngLat(-4.0, 39.9));
    });

    expect(FakeMarker.placed().map((marker) => marker.lngLat)).toEqual([[-4.0, 39.9]]);
  });

  it('numbers the markers in the order of the route', () => {
    renderWithPoints([-3.7, 40.4], [-3.6, 40.5], [-3.5, 40.6]);
    clickMarker(0);

    fireEvent.click(screen.getByRole('button', { name: 'Remove point' }));

    expect(FakeMarker.placed().map((marker) => marker.options.element?.textContent)).toEqual([
      '1',
      '2',
    ]);
  });

  it('selects the point of a clicked marker', () => {
    renderWithPoints([-3.7, 40.4], [-3.6, 40.5]);

    clickMarker(1);

    expect(selectedFlags()).toEqual([false, true]);
  });

  it('selects another point when its marker is clicked', () => {
    renderWithPoints([-3.7, 40.4], [-3.6, 40.5]);
    clickMarker(1);

    clickMarker(0);

    expect(selectedFlags()).toEqual([true, false]);
  });

  it('clears the selection when the selected marker is clicked again', () => {
    renderWithPoints([-3.7, 40.4]);
    clickMarker(0);

    clickMarker(0);

    expect(selectedFlags()).toEqual([false]);
  });

  it('clears the selection when Escape is pressed', () => {
    renderWithPoints([-3.7, 40.4]);
    clickMarker(0);

    fireEvent.keyDown(document.documentElement, { key: 'Escape' });

    expect(selectedFlags()).toEqual([false]);
  });

  it('adds a point and clears the selection when the map is clicked', () => {
    const { map } = renderWithPoints([-3.7, 40.4]);
    clickMarker(0);

    act(() => {
      map?.fire('click', clickEvent(-3.6, 40.5));
      vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
    });

    expect(selectedFlags()).toEqual([false, false]);
  });

  it('keeps the selection when a marker is dragged', () => {
    renderWithPoints([-3.7, 40.4]);
    clickMarker(0);

    act(() => {
      FakeMarker.placed()[0]?.drop(lngLat(-4.0, 39.9));
    });

    expect(selectedFlags()).toEqual([true]);
  });

  it('enables the side panel actions when a point is selected', () => {
    renderWithPoints([-3.7, 40.4], [-3.6, 40.5]);
    const removePoint = screen.getByRole('button', { name: 'Remove point' });
    expect(removePoint).toHaveAttribute('aria-disabled', 'true');

    clickMarker(0);

    expect(removePoint).not.toHaveAttribute('aria-disabled');
  });

  it('makes the first and last points waypoints, moving the last one as points are added', () => {
    renderWithPoints([-3.7, 40.4]);

    // A lone point is both the start and the finish.
    expect(emphasizedFlags()).toEqual([true]);

    act(() => {
      FakeMapLibreMap.instances[0]?.fire('click', clickEvent(-3.6, 40.5));
      vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
    });
    act(() => {
      FakeMapLibreMap.instances[0]?.fire('click', clickEvent(-3.5, 40.6));
      vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
    });

    expect(emphasizedFlags()).toEqual([true, false, true]);
  });

  it('keeps the last point a waypoint: its button is disabled, and double-clicks do nothing', () => {
    renderWithPoints([-3.7, 40.4], [-3.6, 40.5]);
    const element = FakeMarker.placed()[1]?.options.element;
    if (element === undefined) throw new Error('The marker has no element');

    fireEvent.dblClick(element);

    expect(emphasizedFlags()).toEqual([true, true]);
    expect(screen.getByRole('button', { name: 'Remove waypoint' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('removes an end point without asking: its waypoint is automatic', () => {
    renderWithPoints([-3.7, 40.4], [-3.6, 40.5], [-3.5, 40.6]);
    clickMarker(2);

    fireEvent.click(screen.getByRole('button', { name: 'Remove point' }));

    expect(FakeMarker.placed()).toHaveLength(2);
    // The new last point is a waypoint now.
    expect(emphasizedFlags()).toEqual([true, true]);
  });

  it('makes the selected point a waypoint, and a plain point again', () => {
    renderWithPoints([-3.7, 40.4], [-3.6, 40.5], [-3.5, 40.6]);
    clickMarker(1);

    fireEvent.click(screen.getByRole('button', { name: 'Make waypoint' }));

    expect(screen.getByRole('button', { name: 'Remove waypoint' })).toBeInTheDocument();
    // Its marker stands out, as the ends do.
    expect(emphasizedFlags()).toEqual([true, true, true]);

    fireEvent.click(screen.getByRole('button', { name: 'Remove waypoint' }));

    expect(screen.getByRole('button', { name: 'Make waypoint' })).toBeInTheDocument();
    expect(emphasizedFlags()).toEqual([true, false, true]);
  });

  it('asks before removing a point that is a waypoint, and keeps it if cancelled', async () => {
    renderWithPoints([-3.7, 40.4], [-3.6, 40.5], [-3.5, 40.6]);
    clickMarker(1);
    fireEvent.click(screen.getByRole('button', { name: 'Make waypoint' }));

    fireEvent.click(screen.getByRole('button', { name: 'Remove point' }));

    // The dialog opens with a transition, so the test waits for it.
    expect(
      await screen.findByRole('dialog', { name: 'Remove this waypoint?' }),
    ).toBeInTheDocument();
    expect(FakeMarker.placed()).toHaveLength(3);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(FakeMarker.placed()).toHaveLength(3);
  });

  it('removes a point that is a waypoint once confirmed, also with Delete', async () => {
    renderWithPoints([-3.7, 40.4], [-3.6, 40.5], [-3.5, 40.6]);
    clickMarker(1);
    fireEvent.click(screen.getByRole('button', { name: 'Make waypoint' }));

    fireEvent.keyDown(document.documentElement, { key: 'Delete' });
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));

    expect(FakeMarker.placed().map((marker) => marker.lngLat)).toEqual([
      [-3.7, 40.4],
      [-3.5, 40.6],
    ]);
  });

  it('removes the selected point with the side panel button', () => {
    renderWithPoints([-3.7, 40.4], [-3.6, 40.5]);
    clickMarker(0);

    fireEvent.click(screen.getByRole('button', { name: 'Remove point' }));

    expect(FakeMarker.placed().map((marker) => marker.lngLat)).toEqual([[-3.6, 40.5]]);
    // Nothing is selected any more.
    expect(screen.getByRole('button', { name: 'Remove point' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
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

    expect(selectedFlags()).toEqual([false]);
  });

  it('routes the segment between the first two points with the saved key', () => {
    vi.useFakeTimers();
    try {
      const { routingServices } = renderWithProviders(<App />, {
        apiKeyStorage: new FakeApiKeyStorage({ openRouteService: 'the-key' }),
      });
      const map = FakeMapLibreMap.instances[0];
      act(() => {
        map?.fire('load', {});
      });
      act(() => {
        map?.fire('click', clickEvent(-3.7, 40.4));
        vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
      });
      act(() => {
        map?.fire('click', clickEvent(-3.6, 40.5));
        vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
      });

      act(() => {
        vi.advanceTimersByTime(ROUTE_DEBOUNCE_MS);
      });

      expect(routingServices.requests.map((request) => [request.from, request.to])).toEqual([
        [
          { lon: -3.7, lat: 40.4 },
          { lon: -3.6, lat: 40.5 },
        ],
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('draws a dashed line until a segment is routed, then its route and points', async () => {
    vi.useFakeTimers();
    try {
      const { routingServices } = renderWithProviders(<App />, {
        apiKeyStorage: new FakeApiKeyStorage({ openRouteService: 'the-key' }),
      });
      const map = FakeMapLibreMap.instances[0];
      act(() => {
        map?.fire('load', {});
      });
      act(() => {
        map?.fire('click', clickEvent(-3.7, 40.4));
        vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
      });
      act(() => {
        map?.fire('click', clickEvent(-3.6, 40.5));
        vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
      });
      const features = () =>
        (map?.getSource('map-view-lines')?.data as { features: unknown[] }).features;

      expect(features()).toMatchObject([
        {
          properties: { dashed: true },
          geometry: {
            coordinates: [
              [-3.7, 40.4],
              [-3.6, 40.5],
            ],
          },
        },
      ]);

      act(() => {
        vi.advanceTimersByTime(ROUTE_DEBOUNCE_MS);
      });
      const request = routingServices.requests[0];
      await act(async () => {
        // A line with two calculated points between its ends.
        const middle = [at(-3.68, 40.42), at(-3.64, 40.47)];
        request?.answer(
          ok({ coordinates: [request.from, ...middle, request.to], suggestedWaypoints: [] }),
        );
        await Promise.resolve();
      });

      expect(features()).toMatchObject([{ properties: { dashed: false } }]);
      // The calculated points between the ends, not the ends, which are the markers.
      expect(map?.getSource('map-view-points')?.data).toMatchObject({
        features: [
          { geometry: { coordinates: [-3.68, 40.42] } },
          { geometry: { coordinates: [-3.64, 40.47] } },
        ],
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('says in the side panel why a file could not be opened, until it is closed', async () => {
    renderWithProviders(<App />);
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (input === null) throw new Error('No file input');

    fireEvent.change(input, { target: { files: [new File(['{}'], 'roadbook.json')] } });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The roadbook could not be opened');
    fireEvent.click(within(alert).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('opens a roadbook file in place of the route, clearing the selection', async () => {
    const { routeStore } = renderWithPoints([-3.7, 40.4], [-3.6, 40.5]);
    const text = serializeRoute(routeStore.getState().route);
    const saved = routeStore.getState().route;
    act(() => {
      routeStore.getState().addControlPoint(at(-3.5, 40.6));
    });
    clickMarker(1);
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (input === null) throw new Error('No file input');

    fireEvent.change(input, { target: { files: [new File([text], 'roadbook.json')] } });
    // A route is drawn, so the app asks first.
    fireEvent.click(await screen.findByRole('button', { name: 'Open' }));

    expect(routeStore.getState().route).toEqual(saved);
    expect(selectedFlags()).toEqual([false, false]);
  });

  it('moves the map to the route of an opened file', async () => {
    const saved = createRouteStore({ newId: () => crypto.randomUUID() });
    saved.getState().addControlPoint(at(-3.7, 40.4));
    saved.getState().addControlPoint(at(-3.6, 40.5));
    const text = serializeRoute(saved.getState().route);
    renderWithProviders(<App />);
    const map = FakeMapLibreMap.instances[0];
    act(() => {
      map?.fire('load', {});
    });
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (input === null) throw new Error('No file input');

    fireEvent.change(input, { target: { files: [new File([text], 'roadbook.json')] } });

    await vi.waitFor(() => {
      // The route's box, with 10 % of its size around it.
      expect(map?.fittedBounds.map(({ bounds }) => bounds)).toEqual([
        [
          [expect.closeTo(-3.71, 10), expect.closeTo(40.39, 10)],
          [expect.closeTo(-3.59, 10), expect.closeTo(40.51, 10)],
        ],
      ]);
    });
  });

  it('says in the side panel why a segment could not be routed', async () => {
    vi.useFakeTimers();
    try {
      const { routingServices } = renderWithProviders(<App />, {
        apiKeyStorage: new FakeApiKeyStorage({ openRouteService: 'the-key' }),
      });
      const map = FakeMapLibreMap.instances[0];
      act(() => {
        map?.fire('load', {});
      });
      act(() => {
        map?.fire('click', clickEvent(-3.7, 40.4));
        vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
      });
      act(() => {
        map?.fire('click', clickEvent(-3.6, 40.5));
        vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
      });
      act(() => {
        vi.advanceTimersByTime(ROUTE_DEBOUNCE_MS);
      });

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();

      await act(async () => {
        routingServices.requests[0]?.answer(err({ kind: 'noRouteFound' }));
        await Promise.resolve();
      });

      expect(screen.getByRole('alert')).toHaveTextContent('Points 1 → 2 could not be routed');
    } finally {
      vi.useRealTimers();
    }
  });

  /**
   * Renders the App with a saved key, adds two points and routes their segment through one
   * calculated point (segment 0, index 1). The map is zoomed in, with that point under every
   * click. Uses fake timers: call it inside a try that restores the real ones.
   *
   * @param suggestedWaypoints - The router's suggestions for the line; none if absent.
   */
  async function renderRoutedWithOnePoint(suggestedWaypoints: number[] = []) {
    vi.useFakeTimers();
    const { routingServices, routeStore } = renderWithProviders(<App />, {
      apiKeyStorage: new FakeApiKeyStorage({ openRouteService: 'the-key' }),
    });
    const map = FakeMapLibreMap.instances[0];
    act(() => {
      map?.fire('load', {});
    });
    act(() => {
      map?.fire('click', clickEvent(-3.7, 40.4));
      vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
    });
    act(() => {
      map?.fire('click', clickEvent(-3.6, 40.5));
      vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
    });
    act(() => {
      vi.advanceTimersByTime(ROUTE_DEBOUNCE_MS);
    });
    const request = routingServices.requests[0];
    await act(async () => {
      request?.answer(
        ok({
          coordinates: [request.from, at(-3.65, 40.45), request.to],
          suggestedWaypoints,
        }),
      );
      await Promise.resolve();
    });
    if (map !== undefined) {
      // The map id of the one calculated point, as the map drew it: its control point's
      // id is a random UUID.
      const drawn = map.getSource('map-view-points')?.data as {
        features: { properties: { id: string } }[];
      };
      const id = drawn.features[0]?.properties.id;
      map.zoom = 15;
      map.renderedFeatures = [{ layer: { id: 'map-view-points' }, properties: { id } }];
    }
    // The properties of each point drawn on the map.
    const pointProperties = () =>
      (
        map?.getSource('map-view-points')?.data as {
          features: { properties: { selected: boolean; emphasized: boolean; variant: string } }[];
        }
      ).features.map((feature) => feature.properties);
    return { map, routingServices, routeStore, pointProperties };
  }

  it('selects a calculated point when it is clicked, and clears it on a second click', async () => {
    try {
      const { map, pointProperties } = await renderRoutedWithOnePoint();
      const selected = () => pointProperties().map((properties) => properties.selected);

      act(() => {
        map?.fire('click', clickEvent(-3.65, 40.45));
        vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
      });

      expect(selected()).toEqual([true]);
      // The click selected the point, and added no control point.
      expect(FakeMarker.placed()).toHaveLength(2);

      act(() => {
        map?.fire('click', clickEvent(-3.65, 40.45));
        vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
      });

      expect(selected()).toEqual([false]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('draws a waypoint the router suggests as a tentative point', async () => {
    try {
      const { pointProperties } = await renderRoutedWithOnePoint([1]);

      expect(pointProperties()).toMatchObject([{ emphasized: true, variant: 'tentative' }]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('accepts a proposed waypoint from the side panel', async () => {
    try {
      const { map, pointProperties } = await renderRoutedWithOnePoint([1]);
      act(() => {
        map?.fire('click', clickEvent(-3.65, 40.45));
        vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
      });

      fireEvent.click(screen.getByRole('button', { name: 'Accept waypoint' }));

      expect(pointProperties()).toMatchObject([{ emphasized: true, variant: 'none' }]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('draws a calculated point that is a waypoint emphasized', async () => {
    try {
      const { map, pointProperties } = await renderRoutedWithOnePoint();
      act(() => {
        map?.fire('click', clickEvent(-3.65, 40.45));
        vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
      });

      fireEvent.click(screen.getByRole('button', { name: 'Make waypoint' }));

      expect(pointProperties()).toMatchObject([{ emphasized: true }]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('toggles the waypoint of a control point with a double-click, and selects it', () => {
    renderWithPoints([-3.7, 40.4], [-3.6, 40.5], [-3.5, 40.6]);
    const element = FakeMarker.placed()[1]?.options.element;
    if (element === undefined) throw new Error('The marker has no element');

    fireEvent.dblClick(element);

    expect(emphasizedFlags()).toEqual([true, true, true]);
    expect(screen.getByRole('button', { name: 'Remove waypoint' })).toBeInTheDocument();

    // The markers were drawn again, so the second double-click goes to the new element.
    const redrawn = FakeMarker.placed()[1]?.options.element;
    if (redrawn === undefined) throw new Error('The marker has no element');
    fireEvent.dblClick(redrawn);

    expect(emphasizedFlags()).toEqual([true, false, true]);
  });

  it('toggles the waypoint of a calculated point with a double-click', async () => {
    try {
      const { map, pointProperties } = await renderRoutedWithOnePoint();
      const doubleClick = () => {
        act(() => {
          map?.fire('dblclick', { ...clickEvent(-3.65, 40.45), preventDefault: vi.fn() });
        });
      };

      doubleClick();

      expect(pointProperties()).toMatchObject([{ emphasized: true, selected: true }]);

      doubleClick();

      expect(pointProperties()).toMatchObject([{ emphasized: false, selected: true }]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('moves a calculated point when it is dragged, keeping it selected', async () => {
    try {
      const { map, pointProperties } = await renderRoutedWithOnePoint();
      const mouse = (x: number, lng: number, lat: number) => ({
        ...clickEvent(lng, lat),
        point: { x, y: 100 },
        preventDefault: vi.fn(),
      });
      // The position of each point drawn on the map.
      const drawnPositions = () =>
        (
          map?.getSource('map-view-points')?.data as {
            features: { geometry: { coordinates: number[] } }[];
          }
        ).features.map((feature) => feature.geometry.coordinates);
      act(() => {
        map?.fire('click', clickEvent(-3.65, 40.45));
        vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
      });

      act(() => {
        map?.fire('mousedown', mouse(100, -3.65, 40.45));
        map?.fire('mousemove', mouse(140, -3.64, 40.46));
        map?.fire('mouseup', mouse(140, -3.64, 40.46));
      });

      expect(drawnPositions()).toEqual([[-3.64, 40.46]]);
      expect(pointProperties()).toMatchObject([{ selected: true }]);
      // The segment keeps its line: no new routing request.
      expect(map?.getSource('map-view-lines')?.data).toMatchObject({
        features: [{ properties: { dashed: false } }],
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('removes the selected calculated point from the side panel, keeping the segment routed', async () => {
    try {
      const { map, pointProperties } = await renderRoutedWithOnePoint();
      act(() => {
        map?.fire('click', clickEvent(-3.65, 40.45));
        vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
      });

      fireEvent.click(screen.getByRole('button', { name: 'Remove point' }));

      expect(pointProperties()).toEqual([]);
      // Nothing is selected any more.
      expect(screen.getByRole('button', { name: 'Remove point' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      expect(map?.getSource('map-view-lines')?.data).toMatchObject({
        features: [{ properties: { dashed: false } }],
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('asks before removing a calculated point that is a waypoint, also with Delete', async () => {
    try {
      const { map, pointProperties } = await renderRoutedWithOnePoint();
      // Makes the point a waypoint, and selects it.
      act(() => {
        map?.fire('dblclick', { ...clickEvent(-3.65, 40.45), preventDefault: vi.fn() });
      });
      // The dialog opens with a transition, which needs a clock that runs on its own.
      vi.useFakeTimers({ shouldAdvanceTime: true });

      fireEvent.keyDown(document.documentElement, { key: 'Delete' });
      const dialog = await screen.findByRole('dialog', { name: 'Remove this waypoint?' });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));

      expect(pointProperties()).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('asks before removing a control point next to a line changed by hand', async () => {
    try {
      const { map } = await renderRoutedWithOnePoint();
      // Moves the calculated point, which edits the segment.
      act(() => {
        map?.fire('mousedown', { ...clickEvent(-3.65, 40.45), preventDefault: vi.fn() });
        map?.fire('mousemove', {
          ...clickEvent(-3.64, 40.46),
          point: { x: 140, y: 100 },
          preventDefault: vi.fn(),
        });
        map?.fire('mouseup', { ...clickEvent(-3.64, 40.46), point: { x: 140, y: 100 } });
      });
      // The dialog opens with a transition, which needs a clock that runs on its own.
      vi.useFakeTimers({ shouldAdvanceTime: true });
      clickMarker(1);

      fireEvent.click(screen.getByRole('button', { name: 'Remove point' }));
      const dialog = await screen.findByRole('dialog', { name: 'Remove this point?' });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

      expect(FakeMarker.placed()).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('asks before moving a control point next to a line changed by hand', async () => {
    try {
      const { map } = await renderRoutedWithOnePoint();
      // Moves the calculated point, which edits the segment.
      act(() => {
        map?.fire('mousedown', { ...clickEvent(-3.65, 40.45), preventDefault: vi.fn() });
        map?.fire('mousemove', {
          ...clickEvent(-3.64, 40.46),
          point: { x: 140, y: 100 },
          preventDefault: vi.fn(),
        });
        map?.fire('mouseup', { ...clickEvent(-3.64, 40.46), point: { x: 140, y: 100 } });
      });
      // The dialog opens with a transition, which needs a clock that runs on its own.
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const lineIsDashed = () =>
        (
          map?.getSource('map-view-lines')?.data as {
            features: { properties: { dashed: boolean } }[];
          }
        ).features[0]?.properties.dashed;

      act(() => {
        FakeMarker.placed()[1]?.drop(lngLat(-3.61, 40.51));
      });
      const ask = await screen.findByRole('dialog', { name: 'Calculate the route again?' });
      fireEvent.click(within(ask).getByRole('button', { name: 'Cancel' }));

      expect(FakeMarker.placed()[1]?.lngLat).toEqual([-3.6, 40.5]);
      expect(lineIsDashed()).toBe(false);

      act(() => {
        FakeMarker.placed()[1]?.drop(lngLat(-3.61, 40.51));
      });
      const again = await screen.findByRole('dialog', { name: 'Calculate the route again?' });
      fireEvent.click(within(again).getByRole('button', { name: 'Move' }));

      expect(FakeMarker.placed()[1]?.lngLat).toEqual([-3.61, 40.51]);
      // The segment needs routing again.
      expect(lineIsDashed()).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('inserts a plain point where a line is double-clicked, and selects it', async () => {
    try {
      const { map, pointProperties } = await renderRoutedWithOnePoint();
      // The routed line, under the next double-click instead of the point.
      const [line] = (map?.getSource('map-view-lines')?.data as { features: { id: string }[] })
        .features;
      if (map !== undefined) {
        map.renderedFeatures = [{ layer: { id: 'map-view-lines' }, properties: { id: line?.id } }];
      }

      act(() => {
        map?.fire('dblclick', { ...clickEvent(-3.68, 40.42), preventDefault: vi.fn() });
      });

      // A new point between the first control point and the calculated one.
      expect(pointProperties()).toMatchObject([
        { emphasized: false, selected: true },
        { emphasized: false, selected: false },
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows the roadbook with the waypoints and their tulips, and selects one picked in it', async () => {
    try {
      await renderRoutedWithOnePoint();

      const roadbook = screen.getByRole('table', { name: 'Roadbook' });
      const [start, finish] = within(roadbook).getAllByRole('row');
      if (start === undefined || finish === undefined) throw new Error('Missing rows');
      expect(start).toHaveTextContent('Total 0.00');
      // The routed line from the start to the finish, through one point: two stretches of
      // about 7 km each.
      expect(finish).toHaveTextContent('Total 13.97');
      expect(finish).toHaveTextContent('From previous 13.97');
      expect(within(finish).getByRole('img', { name: 'Tulip of waypoint 2' })).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Select waypoint 2' }));

      expect(finish).toHaveAttribute('aria-selected', 'true');
      expect(selectedFlags()).toEqual([false, true]);
    } finally {
      vi.useRealTimers();
    }
  });

  /**
   * Renders a routed route whose finish's tulip has one more road, to the left of the junction,
   * and selects the finish. Returns the store, a way to tap the roads of its tulip, and its
   * tulip as stored.
   */
  async function renderFinishWithSideRoad() {
    const { routeStore } = await renderRoutedWithOnePoint();
    const finish = waypointDetails(routeStore.getState().route)[1];
    if (finish?.turn === undefined) throw new Error('The finish has no turn');
    const sideRoad = { end: { x: -60, y: 0 }, type: 'track' as const, handles: [] };
    act(() => {
      routeStore.getState().setWaypointTulip(finish.waypoint.id, {
        ...defaultTulip(finish.turn ?? 0),
        roads: [sideRoad],
      });
    });
    fireEvent.click(screen.getByRole('button', { name: 'Select waypoint 2' }));

    /**
     * Taps a road of the finish's tulip, the last stage: the side road or the way out. In a
     * browser, the tap also reaches the row, as a click on the page.
     */
    function tapRoad(road: 'sideRoad' | 'roadOut') {
      const stage = Konva.stages.at(-1);
      // The lines that listen to taps: the side road and its end bar, the way out and its arrow.
      const lines = stage?.find<Konva.Line>('Line').filter((line) => line.listening()) ?? [];
      act(() => {
        lines[road === 'sideRoad' ? 0 : 2]?.fire('click');
      });
      if (stage !== undefined) fireEvent.click(stage.container());
    }
    const finishTulip = () => waypointDetails(routeStore.getState().route)[1]?.waypoint.tulip;
    /** The ids of the route's points: a tulip edit changes its point, but removes none. */
    const pointIds = () => routeStore.getState().route.controlPoints.map((point) => point.id);
    return { routeStore, tapRoad, finishTulip, pointIds };
  }

  it('removes the road selected in the tulip of the selected waypoint', async () => {
    try {
      const { tapRoad, finishTulip } = await renderFinishWithSideRoad();
      // With nothing selected in the tulip, the remove button cannot be used.
      expect(screen.getByRole('button', { name: 'Remove from tulip' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );

      tapRoad('sideRoad');
      // With the road selected, the button is named after it.
      fireEvent.click(screen.getByRole('button', { name: 'Remove road' }));

      expect(finishTulip()?.roads).toEqual([]);
      expect(screen.getByRole('button', { name: 'Remove from tulip' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('removes the road selected in the tulip with Delete, keeping the waypoint', async () => {
    try {
      const { tapRoad, finishTulip, pointIds } = await renderFinishWithSideRoad();
      const points = pointIds();

      tapRoad('sideRoad');
      fireEvent.keyDown(document.documentElement, { key: 'Delete' });

      expect(finishTulip()?.roads).toEqual([]);
      expect(pointIds()).toEqual(points);
    } finally {
      vi.useRealTimers();
    }
  });

  it('removes nothing with Delete when the way out is selected in the tulip', async () => {
    try {
      const { tapRoad, finishTulip, pointIds } = await renderFinishWithSideRoad();
      const points = pointIds();
      const tulip = finishTulip();

      tapRoad('roadOut');
      expect(screen.getByRole('button', { name: 'Remove road' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      fireEvent.keyDown(document.documentElement, { key: 'Delete' });

      expect(finishTulip()).toEqual(tulip);
      expect(pointIds()).toEqual(points);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows a waypoint picked in the list on the map, turned to its way in, and closer on a double-click', async () => {
    try {
      const { map } = await renderRoutedWithOnePoint();
      if (map !== undefined) map.zoom = 12;

      fireEvent.click(screen.getByRole('button', { name: 'Select waypoint 2' }));

      // The finish, reached heading north-east: that direction goes to the top of the map.
      const centred = map?.easedTo.at(-1);
      expect(centred).toMatchObject({ center: [-3.6, 40.5], zoom: undefined });
      expect(centred?.bearing).toBeGreaterThan(0);
      expect(centred?.bearing).toBeLessThan(90);

      fireEvent.doubleClick(screen.getByRole('button', { name: 'Select waypoint 2' }));

      expect(map?.easedTo.at(-1)).toMatchObject({
        center: [-3.6, 40.5],
        bearing: centred?.bearing,
        zoom: 18,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('says how many waypoints routing removed, until the user closes it', async () => {
    try {
      const { map, routingServices } = await renderRoutedWithOnePoint();
      // The calculated point between the two control points becomes a waypoint.
      act(() => {
        map?.fire('click', clickEvent(-3.65, 40.45));
      });
      fireEvent.click(screen.getByRole('button', { name: 'Make waypoint' }));

      // The last point moves, and its segment is routed again far from the waypoint.
      act(() => {
        FakeMarker.placed()[1]?.drop(lngLat(-3.5, 40.6));
      });
      act(() => {
        vi.advanceTimersByTime(ROUTE_DEBOUNCE_MS);
      });
      const request = routingServices.requests[1];
      await act(async () => {
        request?.answer(
          ok({
            coordinates: [request.from, at(-3.55, 40.55), request.to],
            suggestedWaypoints: [],
          }),
        );
        await Promise.resolve();
      });

      expect(screen.getByRole('status')).toHaveTextContent('1 waypoint was removed');

      fireEvent.click(screen.getByRole('button', { name: 'Close' }));

      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('asks to review the waypoint of a moved point, until it is marked as reviewed', () => {
    renderWithPoints([-3.7, 40.4], [-3.6, 40.5]);
    // The first point is always a waypoint; moving it means its waypoint needs review.
    act(() => {
      FakeMarker.placed()[0]?.drop(lngLat(-3.75, 40.35));
    });
    clickMarker(0);
    const markReviewed = screen.getByRole('button', { name: 'Mark as reviewed' });
    expect(markReviewed).not.toHaveAttribute('aria-disabled');

    fireEvent.click(markReviewed);

    expect(markReviewed).toHaveAttribute('aria-disabled', 'true');
  });

  it('has a settings button in the title bar', () => {
    renderWithProviders(<App />);

    expect(screen.getByRole('button', { name: 'Open settings' })).toBeInTheDocument();
  });
});
