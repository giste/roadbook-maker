// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { act, fireEvent, screen } from '@testing-library/react';
import type { LngLatBoundsLike } from 'maplibre-gl';
import { DARK_COLOR_SCHEME, LIGHT_COLOR_SCHEME } from '@giste/theme';
import { geoPoint, type GeoPoint } from '@roadbook-maker/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FakeMapLibreMap, FakeMarker, FakeNavigationControl } from '../../test/fake-maplibre';
import { renderWithProviders } from '../../test/render';
import { type BaseMap, DEFAULT_BASE_MAP } from './base-maps';
import type { MapLine, MapMarker, MapPoint } from './map-types';
import { FOCUS_MAX_ZOOM, MapView } from './map-view';
import { MAP_CLICK_DELAY_MS } from './use-map-interactions';

const BOUNDS: LngLatBoundsLike = [
  [-10, 35],
  [5, 44],
];

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const MADRID: MapMarker = { id: 'madrid', position: at(-3.7, 40.4) };
const TOLEDO: MapMarker = { id: 'toledo', position: at(-4.0, 39.9) };

/** Fires the map's `load` event. It updates React state, so it goes inside act(). */
function loadMap(map = FakeMapLibreMap.instances[0]) {
  act(() => {
    map?.fire('load', {});
  });
}

/** Where each placed marker is, as `[lon, lat]`. */
const placedPositions = () => FakeMarker.placed().map((marker) => marker.lngLat);

/** Whether each placed marker is drawn as selected. */
const selectedFlags = () =>
  FakeMarker.placed().map(
    (marker) => marker.options.element?.classList.contains('map-marker--selected') ?? false,
  );

/**
 * A MapLibre click event at `lngLat`. `wrap()` returns `wrapped`, the position MapLibre
 * would bring the longitude back to (the same one by default).
 */
function clickEvent(
  lngLat: { lng: number; lat: number },
  wrapped = lngLat,
  target: EventTarget = document.createElement('canvas'),
) {
  return {
    lngLat: { ...lngLat, wrap: () => wrapped },
    point: { x: 100, y: 100 },
    originalEvent: { target },
  };
}

/** A fake MapLibre `LngLat` whose `wrap()` returns `wrapped`. */
function lngLat(lng: number, lat: number, wrapped = { lng, lat }) {
  return { lng, lat, wrap: () => wrapped };
}

describe('MapView', () => {
  // Map clicks are reported after MAP_CLICK_DELAY_MS, so the tests move a fake clock. It
  // also runs on its own, so animations and waits still end.
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('creates a map in its container with the base map style and the initial bounds', () => {
    renderWithProviders(<MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} />);

    expect(FakeMapLibreMap.instances).toHaveLength(1);
    const options = FakeMapLibreMap.instances[0]?.options;
    expect(options?.container).toBe(screen.getByTestId('map-view'));
    expect(options?.style).toBe(DEFAULT_BASE_MAP.styleUrl);
    expect(options?.bounds).toBe(BOUNDS);
  });

  it('moves to focusBounds once the map has loaded, without passing the focus zoom', () => {
    const focus: LngLatBoundsLike = [
      [-3.7, 40.4],
      [-3.6, 40.5],
    ];
    renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} focusBounds={focus} />,
    );
    const map = FakeMapLibreMap.instances[0];
    expect(map?.fittedBounds).toEqual([]);

    loadMap();

    expect(map?.fittedBounds).toEqual([
      { bounds: focus, options: { padding: 20, maxZoom: FOCUS_MAX_ZOOM } },
    ]);
  });

  it('moves again to each new focusBounds, keeping the same map', () => {
    const focus: LngLatBoundsLike = [
      [-3.7, 40.4],
      [-3.6, 40.5],
    ];
    const { rerender } = renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} focusBounds={focus} />,
    );
    loadMap();

    // The same bounds: the map stays where the user moved it.
    rerender(<MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} focusBounds={focus} />);
    // A new object, even with the same corners: the map moves again.
    const again: LngLatBoundsLike = [
      [-3.7, 40.4],
      [-3.6, 40.5],
    ];
    rerender(<MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} focusBounds={again} />);

    const map = FakeMapLibreMap.instances[0];
    expect(FakeMapLibreMap.instances).toHaveLength(1);
    expect(map?.fittedBounds.map(({ bounds }) => bounds)).toEqual([focus, again]);
    expect(map?.fittedBounds[1]?.bounds).toBe(again);
  });

  it('does not move without focusBounds', () => {
    renderWithProviders(<MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} />);

    loadMap();

    expect(FakeMapLibreMap.instances[0]?.fittedBounds).toEqual([]);
  });

  describe('focusPoint', () => {
    const MADRID = at(-3.7, 40.4);

    it('centres the point once the map has loaded, keeping rotation and zoom', () => {
      renderWithProviders(
        <MapView
          baseMap={DEFAULT_BASE_MAP}
          initialBounds={BOUNDS}
          focusPoint={{ position: MADRID }}
        />,
      );
      const map = FakeMapLibreMap.instances[0];
      expect(map?.easedTo).toEqual([]);

      loadMap();

      expect(map?.easedTo).toEqual([{ center: [-3.7, 40.4], bearing: undefined, zoom: undefined }]);
    });

    it('turns the map to the bearing', () => {
      renderWithProviders(
        <MapView
          baseMap={DEFAULT_BASE_MAP}
          initialBounds={BOUNDS}
          focusPoint={{ position: MADRID, bearing: -90 }}
        />,
      );

      loadMap();

      expect(FakeMapLibreMap.instances[0]?.easedTo[0]?.bearing).toBe(-90);
    });

    it.each([
      { case: 'zooms in to minZoom from further out', current: 12, expected: 17 },
      { case: 'keeps a closer zoom', current: 18, expected: 18 },
    ])('$case', ({ current, expected }) => {
      renderWithProviders(
        <MapView
          baseMap={DEFAULT_BASE_MAP}
          initialBounds={BOUNDS}
          focusPoint={{ position: MADRID, minZoom: 17 }}
        />,
      );
      const map = FakeMapLibreMap.instances[0];
      if (map !== undefined) map.zoom = current;

      loadMap();

      expect(map?.easedTo[0]?.zoom).toBe(expected);
    });

    it('moves again to each new focusPoint, keeping the same map', () => {
      const focus = { position: MADRID };
      const { rerender } = renderWithProviders(
        <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} focusPoint={focus} />,
      );
      loadMap();

      // The same object: the map stays where the user moved it.
      rerender(<MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} focusPoint={focus} />);
      // A new object, even with the same point: the map moves again.
      rerender(
        <MapView
          baseMap={DEFAULT_BASE_MAP}
          initialBounds={BOUNDS}
          focusPoint={{ position: MADRID }}
        />,
      );

      expect(FakeMapLibreMap.instances).toHaveLength(1);
      expect(FakeMapLibreMap.instances[0]?.easedTo).toHaveLength(2);
    });

    it('does not move without focusPoint', () => {
      renderWithProviders(<MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} />);

      loadMap();

      expect(FakeMapLibreMap.instances[0]?.easedTo).toEqual([]);
    });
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

    loadMap();
    FakeMapLibreMap.instances[0]?.fire('click', clickEvent({ lng: -3.7, lat: 40.4 }));
    vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);

    expect(onMapClick).toHaveBeenCalledWith({ lon: -3.7, lat: 40.4 });
  });

  it('wraps the longitude of a click past the antimeridian', () => {
    const onMapClick = vi.fn();
    renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} onMapClick={onMapClick} />,
    );

    loadMap();
    FakeMapLibreMap.instances[0]?.fire(
      'click',
      clickEvent({ lng: 356.3, lat: 40.4 }, { lng: -3.7, lat: 40.4 }),
    );
    vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);

    expect(onMapClick).toHaveBeenCalledWith({ lon: -3.7, lat: 40.4 });
  });

  it('uses the latest onMapClick without creating the map again', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} onMapClick={first} />,
    );

    loadMap();
    rerender(<MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} onMapClick={second} />);
    FakeMapLibreMap.instances[0]?.fire('click', clickEvent({ lng: -3.7, lat: 40.4 }));
    vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);

    expect(FakeMapLibreMap.instances).toHaveLength(1);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
  });

  it('waits before reporting a click, in case it starts a double-click', () => {
    const onMapClick = vi.fn();
    renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} onMapClick={onMapClick} />,
    );

    loadMap();
    FakeMapLibreMap.instances[0]?.fire('click', clickEvent({ lng: -3.7, lat: 40.4 }));

    expect(onMapClick).not.toHaveBeenCalled();

    vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);

    expect(onMapClick).toHaveBeenCalledOnce();
  });

  it('reports neither click of a double-click on the map, and lets it zoom', () => {
    const onMapClick = vi.fn();
    renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} onMapClick={onMapClick} />,
    );
    const map = FakeMapLibreMap.instances[0];
    const preventDefault = vi.fn();

    map?.fire('click', clickEvent({ lng: -3.7, lat: 40.4 }));
    map?.fire('click', clickEvent({ lng: -3.7, lat: 40.4 }));
    map?.fire('dblclick', { ...clickEvent({ lng: -3.7, lat: 40.4 }), preventDefault });
    vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);

    expect(onMapClick).not.toHaveBeenCalled();
    expect(preventDefault).not.toHaveBeenCalled();
  });

  it('ignores a click when there is no onMapClick', () => {
    renderWithProviders(<MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} />);

    expect(() => {
      FakeMapLibreMap.instances[0]?.fire('click', clickEvent({ lng: -3.7, lat: 40.4 }));
      vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);
    }).not.toThrow();
  });

  it('ignores a click on a marker', () => {
    const onMapClick = vi.fn();
    renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} onMapClick={onMapClick} />,
    );
    // The pin inside a marker element, as MapLibre builds it.
    const marker = document.createElement('div');
    marker.className = 'maplibregl-marker';
    const pin = document.createElement('svg');
    marker.append(pin);

    FakeMapLibreMap.instances[0]?.fire(
      'click',
      clickEvent({ lng: -3.7, lat: 40.4 }, undefined, pin),
    );
    vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);

    expect(onMapClick).not.toHaveBeenCalled();
  });

  it('logs a click outside valid coordinates and does not call onMapClick', () => {
    const onMapClick = vi.fn();
    const { logger } = renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} onMapClick={onMapClick} />,
    );

    loadMap();
    FakeMapLibreMap.instances[0]?.fire('click', clickEvent({ lng: 0, lat: 95 }));
    vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);

    expect(onMapClick).not.toHaveBeenCalled();
    expect(logger.entries).toEqual([
      {
        level: 'error',
        message: 'Map position outside valid coordinates',
        details: [{ lng: 0, lat: 95 }],
      },
    ]);
  });

  it('draws the markers once the map has loaded', () => {
    renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} markers={[MADRID, TOLEDO]} />,
    );
    expect(FakeMarker.instances).toHaveLength(0);

    loadMap();

    expect(placedPositions()).toEqual([
      [-3.7, 40.4],
      [-4.0, 39.9],
    ]);
    expect(FakeMarker.placed()[0]?.map).toBe(FakeMapLibreMap.instances[0]);
  });

  it('draws the markers again when they change', () => {
    const { rerender } = renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} markers={[MADRID]} />,
    );
    loadMap();

    rerender(<MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} markers={[TOLEDO]} />);

    expect(placedPositions()).toEqual([[-4.0, 39.9]]);
  });

  it('removes the markers when it unmounts', () => {
    const { unmount } = renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} markers={[MADRID]} />,
    );
    loadMap();

    unmount();

    expect(FakeMarker.placed()).toHaveLength(0);
  });

  it('draws the markers on a new map when the map is created again', () => {
    const { rerender } = renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} markers={[MADRID]} />,
    );
    loadMap();

    // New bounds create a new map, which loads in turn.
    rerender(
      <MapView
        baseMap={DEFAULT_BASE_MAP}
        initialBounds={[
          [0, 0],
          [1, 1],
        ]}
        markers={[MADRID]}
      />,
    );
    const newMap = FakeMapLibreMap.instances[1];
    expect(FakeMarker.placed()).toHaveLength(0);
    loadMap(newMap);

    expect(FakeMarker.placed().map((marker) => marker.map)).toEqual([newMap]);
  });

  it('makes markers draggable only when onMarkerDragEnd is given', () => {
    const { rerender } = renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} markers={[MADRID]} />,
    );
    loadMap();
    expect(FakeMarker.placed()[0]?.options.draggable).toBe(false);

    rerender(
      <MapView
        baseMap={DEFAULT_BASE_MAP}
        initialBounds={BOUNDS}
        markers={[MADRID]}
        onMarkerDragEnd={vi.fn()}
      />,
    );

    expect(FakeMarker.placed()[0]?.options.draggable).toBe(true);
  });

  it('calls onMarkerDragEnd with the id and wrapped position of a dropped marker', () => {
    const onMarkerDragEnd = vi.fn();
    renderWithProviders(
      <MapView
        baseMap={DEFAULT_BASE_MAP}
        initialBounds={BOUNDS}
        markers={[MADRID, TOLEDO]}
        onMarkerDragEnd={onMarkerDragEnd}
      />,
    );
    loadMap();

    FakeMarker.placed()[1]?.drop(lngLat(356, 39.9, { lng: -4, lat: 39.9 }));

    expect(onMarkerDragEnd).toHaveBeenCalledWith('toledo', { lon: -4, lat: 39.9 });
  });

  it('puts a dropped marker back where it is given, until the parent moves it', () => {
    renderWithProviders(
      <MapView
        baseMap={DEFAULT_BASE_MAP}
        initialBounds={BOUNDS}
        markers={[MADRID, TOLEDO]}
        onMarkerDragEnd={vi.fn()}
      />,
    );
    loadMap();

    FakeMarker.placed()[1]?.drop(lngLat(-4.1, 39.8));

    expect(placedPositions()).toEqual([
      [-3.7, 40.4],
      [-4.0, 39.9],
    ]);
  });

  it('logs a dropped marker outside valid coordinates and does not report it', () => {
    const onMarkerDragEnd = vi.fn();
    const { logger } = renderWithProviders(
      <MapView
        baseMap={DEFAULT_BASE_MAP}
        initialBounds={BOUNDS}
        markers={[MADRID]}
        onMarkerDragEnd={onMarkerDragEnd}
      />,
    );
    loadMap();

    FakeMarker.placed()[0]?.drop(lngLat(0, 95));

    expect(onMarkerDragEnd).not.toHaveBeenCalled();
    expect(logger.entries[0]?.message).toBe('Map position outside valid coordinates');
  });

  it('draws each marker as a circle with its label', () => {
    renderWithProviders(
      <MapView
        baseMap={DEFAULT_BASE_MAP}
        initialBounds={BOUNDS}
        markers={[{ ...MADRID, label: '1' }, TOLEDO]}
      />,
    );
    loadMap();

    const elements = FakeMarker.placed().map((marker) => marker.options.element);
    // Our class, and the one MapLibre gives every marker.
    expect(elements.map((element) => element?.className)).toEqual([
      'map-marker maplibregl-marker',
      'map-marker maplibregl-marker',
    ]);
    expect(elements.map((element) => element?.textContent)).toEqual(['1', '']);
  });

  it('draws the selected marker as selected and the others not', () => {
    renderWithProviders(
      <MapView
        baseMap={DEFAULT_BASE_MAP}
        initialBounds={BOUNDS}
        markers={[MADRID, TOLEDO]}
        selectedMarkerId="toledo"
      />,
    );
    loadMap();

    expect(selectedFlags()).toEqual([false, true]);
  });

  it('draws emphasized markers as such and the others not', () => {
    renderWithProviders(
      <MapView
        baseMap={DEFAULT_BASE_MAP}
        initialBounds={BOUNDS}
        markers={[MADRID, { ...TOLEDO, emphasized: true }]}
      />,
    );
    loadMap();

    expect(
      FakeMarker.placed().map(
        (marker) => marker.options.element?.classList.contains('map-marker--emphasized') ?? false,
      ),
    ).toEqual([false, true]);
  });

  it('draws the variant of emphasized markers, and ignores it for the others', () => {
    renderWithProviders(
      <MapView
        baseMap={DEFAULT_BASE_MAP}
        initialBounds={BOUNDS}
        markers={[
          { ...MADRID, emphasized: true, variant: 'tentative' },
          { ...TOLEDO, emphasized: true, variant: 'attention' },
          { ...MADRID, id: 'plain', variant: 'attention' },
        ]}
      />,
    );
    loadMap();

    const variantClasses = FakeMarker.placed().map((marker) =>
      [...(marker.options.element?.classList ?? [])].filter(
        (name) => name === 'map-marker--tentative' || name === 'map-marker--attention',
      ),
    );
    expect(variantClasses).toEqual([['map-marker--tentative'], ['map-marker--attention'], []]);
  });

  it('draws the markers again when the selection changes', () => {
    const { rerender } = renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} markers={[MADRID]} />,
    );
    loadMap();

    rerender(
      <MapView
        baseMap={DEFAULT_BASE_MAP}
        initialBounds={BOUNDS}
        markers={[MADRID]}
        selectedMarkerId="madrid"
      />,
    );

    expect(selectedFlags()).toEqual([true]);
  });

  it('calls onMarkerClick with the id of a clicked marker', () => {
    const onMarkerClick = vi.fn();
    renderWithProviders(
      <MapView
        baseMap={DEFAULT_BASE_MAP}
        initialBounds={BOUNDS}
        markers={[MADRID, TOLEDO]}
        onMarkerClick={onMarkerClick}
      />,
    );
    loadMap();

    FakeMarker.placed()[0]?.click();

    expect(onMarkerClick).toHaveBeenCalledWith('madrid');
  });

  it('calls onMarkerDoubleClick with the id of a double-clicked marker, without zooming', () => {
    const onMarkerDoubleClick = vi.fn();
    renderWithProviders(
      <MapView
        baseMap={DEFAULT_BASE_MAP}
        initialBounds={BOUNDS}
        markers={[MADRID, TOLEDO]}
        onMarkerDoubleClick={onMarkerDoubleClick}
      />,
    );
    loadMap();
    const element = FakeMarker.placed()[1]?.options.element;
    if (element === undefined) throw new Error('The marker has no element');
    const preventDefault = vi.fn();

    fireEvent.dblClick(element);
    // MapLibre gets the double-click too, with the marker as its target.
    FakeMapLibreMap.instances[0]?.fire('dblclick', {
      ...clickEvent({ lng: -4.0, lat: 39.9 }, undefined, element),
      preventDefault,
    });

    expect(onMarkerDoubleClick).toHaveBeenCalledWith('toledo');
    expect(preventDefault).toHaveBeenCalled();
  });

  it('ignores a marker click when there is no onMarkerClick', () => {
    renderWithProviders(
      <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} markers={[MADRID]} />,
    );
    loadMap();

    expect(() => {
      FakeMarker.placed()[0]?.click();
    }).not.toThrow();
  });

  describe('color scheme', () => {
    const LINE: MapLine = { id: 'line', coordinates: [MADRID.position, TOLEDO.position] };

    it('creates the map with the dark style in the dark scheme', () => {
      renderWithProviders(
        <MapView baseMap={DEFAULT_BASE_MAP} colorScheme="dark" initialBounds={BOUNDS} />,
      );

      expect(FakeMapLibreMap.instances[0]?.options.style).toBe(DEFAULT_BASE_MAP.darkStyleUrl);
    });

    it('does not give the map its style again once it has loaded', () => {
      renderWithProviders(<MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} />);
      loadMap();

      expect(FakeMapLibreMap.instances[0]?.styles).toEqual([]);
    });

    it('switches the style of the same map when the scheme changes', () => {
      const { rerender } = renderWithProviders(
        <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} markers={[MADRID]} />,
      );
      loadMap();

      rerender(
        <MapView
          baseMap={DEFAULT_BASE_MAP}
          colorScheme="dark"
          initialBounds={BOUNDS}
          markers={[MADRID]}
        />,
      );

      expect(FakeMapLibreMap.instances).toHaveLength(1);
      expect(FakeMapLibreMap.instances[0]?.styles).toEqual([
        { style: DEFAULT_BASE_MAP.darkStyleUrl, options: { diff: false } },
      ]);
      // The markers are not part of the style, so they stay.
      expect(FakeMarker.placed()).toHaveLength(1);
    });

    it('marks its element with the scheme, which picks the markers colors', () => {
      const { rerender } = renderWithProviders(
        <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} />,
      );
      expect(screen.getByTestId('map-view')).toHaveAttribute('data-map-color-scheme', 'light');

      rerender(<MapView baseMap={DEFAULT_BASE_MAP} colorScheme="dark" initialBounds={BOUNDS} />);

      expect(screen.getByTestId('map-view')).toHaveAttribute('data-map-color-scheme', 'dark');
    });

    it('draws the lines and points in the dark palette in the dark scheme', () => {
      renderWithProviders(
        <MapView
          baseMap={DEFAULT_BASE_MAP}
          colorScheme="dark"
          initialBounds={BOUNDS}
          lines={[LINE]}
        />,
      );
      loadMap();

      expect(FakeMapLibreMap.instances[0]?.layers).toMatchObject([
        { id: 'map-view-lines-casing', paint: { 'line-color': DARK_COLOR_SCHEME.onSurface } },
        { id: 'map-view-lines', paint: { 'line-color': DARK_COLOR_SCHEME.primary } },
        { id: 'map-view-lines-dashed', paint: { 'line-color': DARK_COLOR_SCHEME.primary } },
        {
          id: 'map-view-points-selection',
          paint: { 'circle-color': DARK_COLOR_SCHEME.primaryContainer },
        },
        { id: 'map-view-points' },
      ]);
    });

    it('loads a base map with no dark style again when the scheme changes, for the colors', () => {
      const lightOnly: BaseMap = {
        id: 'light-only',
        name: 'Light only',
        type: 'vector',
        styleUrl: 'https://example.com/light',
      };
      const { rerender } = renderWithProviders(
        <MapView baseMap={lightOnly} initialBounds={BOUNDS} lines={[LINE]} />,
      );
      loadMap();
      const map = FakeMapLibreMap.instances[0];

      rerender(
        <MapView baseMap={lightOnly} colorScheme="dark" initialBounds={BOUNDS} lines={[LINE]} />,
      );
      act(() => {
        map?.loadStyle();
      });

      expect(map?.styles).toEqual([
        { style: 'https://example.com/light', options: { diff: false } },
      ]);
      expect(map?.getLayer('map-view-lines')).toMatchObject({
        paint: { 'line-color': DARK_COLOR_SCHEME.primary },
      });
    });

    it('adds the lines and points to the new style once it has loaded, with the latest data', () => {
      const { rerender } = renderWithProviders(
        <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} lines={[LINE]} />,
      );
      loadMap();
      const map = FakeMapLibreMap.instances[0];

      rerender(
        <MapView
          baseMap={DEFAULT_BASE_MAP}
          colorScheme="dark"
          initialBounds={BOUNDS}
          lines={[LINE]}
        />,
      );
      // While the new style loads, nothing is added to it, even when the lines change.
      const moved: MapLine = { ...LINE, coordinates: [TOLEDO.position, MADRID.position] };
      rerender(
        <MapView
          baseMap={DEFAULT_BASE_MAP}
          colorScheme="dark"
          initialBounds={BOUNDS}
          lines={[moved]}
        />,
      );
      expect(map?.layers).toHaveLength(0);

      act(() => {
        map?.loadStyle();
      });

      expect(map?.layers).toHaveLength(5);
      expect(map?.getSource('map-view-lines')?.data).toMatchObject({
        features: [
          {
            geometry: {
              coordinates: [
                [-4.0, 39.9],
                [-3.7, 40.4],
              ],
            },
          },
        ],
      });
    });
  });

  describe('lines', () => {
    const ROUTED: MapLine = {
      id: 'routed',
      coordinates: [MADRID.position, at(-3.8, 40.2), TOLEDO.position],
    };
    const PENDING: MapLine = {
      id: 'pending',
      coordinates: [TOLEDO.position, MADRID.position],
      dashed: true,
    };

    /** The data of the lines' source, if it was added. */
    const linesData = (map = FakeMapLibreMap.instances[0]) =>
      map?.getSource('map-view-lines')?.data;

    it('adds a source with the lines as GeoJSON once the map has loaded', () => {
      renderWithProviders(
        <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} lines={[ROUTED, PENDING]} />,
      );
      expect(linesData()).toBeUndefined();

      loadMap();

      expect(linesData()).toEqual({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            id: 'routed',
            properties: { id: 'routed', dashed: false },
            geometry: {
              type: 'LineString',
              coordinates: [
                [-3.7, 40.4],
                [-3.8, 40.2],
                [-4.0, 39.9],
              ],
            },
          },
          {
            type: 'Feature',
            id: 'pending',
            properties: { id: 'pending', dashed: true },
            geometry: {
              type: 'LineString',
              coordinates: [
                [-4.0, 39.9],
                [-3.7, 40.4],
              ],
            },
          },
        ],
      });
    });

    it('draws solid lines in the primary color over a casing, dashed lines apart, then points', () => {
      renderWithProviders(
        <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} lines={[ROUTED]} />,
      );
      loadMap();

      expect(FakeMapLibreMap.instances[0]?.layers).toMatchObject([
        {
          id: 'map-view-lines-casing',
          filter: ['!', ['get', 'dashed']],
          paint: { 'line-color': LIGHT_COLOR_SCHEME.onSurface },
        },
        {
          id: 'map-view-lines',
          filter: ['!', ['get', 'dashed']],
          paint: { 'line-color': LIGHT_COLOR_SCHEME.primary },
        },
        {
          id: 'map-view-lines-dashed',
          filter: ['get', 'dashed'],
          paint: { 'line-color': LIGHT_COLOR_SCHEME.primary, 'line-dasharray': [2, 2] },
        },
        { id: 'map-view-points-selection', type: 'circle' },
        { id: 'map-view-points', type: 'circle' },
      ]);
    });

    it('gives the source the new lines when they change, without adding layers again', () => {
      const { rerender } = renderWithProviders(
        <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} lines={[ROUTED]} />,
      );
      loadMap();

      rerender(<MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} lines={[PENDING]} />);

      expect(linesData()).toMatchObject({ features: [{ id: 'pending' }] });
      expect(FakeMapLibreMap.instances[0]?.layers).toHaveLength(5);
    });

    it('adds the lines to a new map when the map is created again', () => {
      const { rerender } = renderWithProviders(
        <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} lines={[ROUTED]} />,
      );
      loadMap();

      rerender(
        <MapView
          baseMap={DEFAULT_BASE_MAP}
          initialBounds={[
            [0, 0],
            [1, 1],
          ]}
          lines={[ROUTED]}
        />,
      );
      const newMap = FakeMapLibreMap.instances[1];
      loadMap(newMap);

      expect(linesData(newMap)).toMatchObject({ features: [{ id: 'routed' }] });
    });

    describe('double-clicks', () => {
      /**
       * Renders the map with the lines and a fake callback, loads it, and draws the routed
       * line under any click.
       */
      function renderDoubleClickable() {
        const onLineDoubleClick = vi.fn();
        const onPointDoubleClick = vi.fn();
        renderWithProviders(
          <MapView
            baseMap={DEFAULT_BASE_MAP}
            initialBounds={BOUNDS}
            lines={[ROUTED, PENDING]}
            onLineDoubleClick={onLineDoubleClick}
            onPointDoubleClick={onPointDoubleClick}
          />,
        );
        loadMap();
        const map = FakeMapLibreMap.instances[0];
        if (map !== undefined) {
          map.renderedFeatures = [
            { layer: { id: 'map-view-lines' }, properties: { id: 'routed', dashed: false } },
          ];
        }
        return { map, onLineDoubleClick, onPointDoubleClick };
      }

      it('shows the copy cursor over a line, to add a waypoint', () => {
        const { map } = renderDoubleClickable();

        map?.fire('mousemove', clickEvent({ lng: -3.8, lat: 40.2 }));

        expect(map?.canvas.style.cursor).toBe('copy');
      });

      it("leaves the map's own cursor away from the lines", () => {
        const { map } = renderDoubleClickable();
        map?.fire('mousemove', clickEvent({ lng: -3.8, lat: 40.2 }));
        if (map !== undefined) map.renderedFeatures = [];

        map?.fire('mousemove', clickEvent({ lng: -3.7, lat: 40.4 }));

        expect(map?.canvas.style.cursor).toBe('');
      });

      it('reports a double-click on a line with its position, and stops the map from zooming', () => {
        const { map, onLineDoubleClick } = renderDoubleClickable();
        const preventDefault = vi.fn();

        map?.fire('dblclick', { ...clickEvent({ lng: -3.8, lat: 40.2 }), preventDefault });

        expect(onLineDoubleClick).toHaveBeenCalledWith('routed', at(-3.8, 40.2));
        expect(preventDefault).toHaveBeenCalled();
      });

      it('reports a double-click on a point over a line as one on the point only', () => {
        const { map, onLineDoubleClick, onPointDoubleClick } = renderDoubleClickable();
        map?.renderedFeatures.push({
          layer: { id: 'map-view-points' },
          properties: { id: 'p1', emphasized: true },
        });

        map?.fire('dblclick', { ...clickEvent({ lng: -3.8, lat: 40.2 }), preventDefault() {} });

        expect(onPointDoubleClick).toHaveBeenCalledWith('p1');
        expect(onLineDoubleClick).not.toHaveBeenCalled();
      });

      it('lets the map zoom on a double-click away from the lines', () => {
        const { map, onLineDoubleClick } = renderDoubleClickable();
        if (map !== undefined) map.renderedFeatures = [];
        const preventDefault = vi.fn();

        map?.fire('dblclick', { ...clickEvent({ lng: -3.7, lat: 40.4 }), preventDefault });

        expect(onLineDoubleClick).not.toHaveBeenCalled();
        expect(preventDefault).not.toHaveBeenCalled();
      });
    });
  });

  describe('points', () => {
    const POINTS: MapPoint[] = [
      { id: 'p1', position: at(-3.8, 40.2) },
      { id: 'p2', position: at(-3.9, 40.0), emphasized: true },
    ];

    /** The data of the points' source, if it was added. */
    const pointsData = (map = FakeMapLibreMap.instances[0]) =>
      map?.getSource('map-view-points')?.data;

    it('adds a source with the points as GeoJSON once the map has loaded', () => {
      renderWithProviders(
        <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} points={POINTS} />,
      );
      expect(pointsData()).toBeUndefined();

      loadMap();

      expect(pointsData()).toEqual({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            id: 'p1',
            properties: { id: 'p1', selected: false, emphasized: false, variant: 'none' },
            geometry: { type: 'Point', coordinates: [-3.8, 40.2] },
          },
          {
            type: 'Feature',
            id: 'p2',
            properties: { id: 'p2', selected: false, emphasized: true, variant: 'none' },
            geometry: { type: 'Point', coordinates: [-3.9, 40.0] },
          },
        ],
      });
    });

    it('gives the source the variant of each point', () => {
      const points: MapPoint[] = [
        { id: 'p1', position: at(-3.8, 40.2), emphasized: true, variant: 'tentative' },
        { id: 'p2', position: at(-3.9, 40.0), emphasized: true, variant: 'attention' },
      ];
      renderWithProviders(
        <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} points={points} />,
      );
      loadMap();

      expect(pointsData()).toMatchObject({
        features: [
          { properties: { variant: 'tentative' } },
          { properties: { variant: 'attention' } },
        ],
      });
    });

    it('draws light circles with a border in the line color, growing with the zoom', () => {
      renderWithProviders(
        <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} points={POINTS} />,
      );
      loadMap();

      const layer = FakeMapLibreMap.instances[0]?.layers.at(-1);
      expect(layer).toMatchObject({
        id: 'map-view-points',
        source: 'map-view-points',
        // Emphasized points over plain ones.
        layout: { 'circle-sort-key': ['case', ['get', 'emphasized'], 1, 0] },
        paint: {
          // Emphasized: primary with a dark border, like the markers; tentative: hollow;
          // attention: the warning role. Plain: light with a primary border.
          'circle-color': [
            'case',
            ['get', 'emphasized'],
            [
              'match',
              ['get', 'variant'],
              'tentative',
              LIGHT_COLOR_SCHEME.onPrimary,
              'attention',
              LIGHT_COLOR_SCHEME.secondary,
              LIGHT_COLOR_SCHEME.primary,
            ],
            LIGHT_COLOR_SCHEME.onPrimary,
          ],
          'circle-stroke-color': [
            'case',
            ['get', 'emphasized'],
            [
              'match',
              ['get', 'variant'],
              'tentative',
              LIGHT_COLOR_SCHEME.primary,
              'attention',
              LIGHT_COLOR_SCHEME.onSurface,
              LIGHT_COLOR_SCHEME.onSurface,
            ],
            LIGHT_COLOR_SCHEME.primary,
          ],
          // Plain points hidden up to zoom 12 and full size from zoom 15; emphasized points
          // shown at every zoom.
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            12,
            ['case', ['get', 'emphasized'], 6, 0],
            15,
            ['case', ['get', 'emphasized'], 6, 4],
          ],
          'circle-stroke-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            12,
            ['case', ['get', 'emphasized'], 2, 0],
            15,
            ['case', ['get', 'emphasized'], 2, 1.5],
          ],
        },
      });
    });

    it('draws a ring in the primary container under the selected point only', () => {
      renderWithProviders(
        <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} points={POINTS} />,
      );
      loadMap();

      const layer = FakeMapLibreMap.instances[0]?.layers.at(-2);
      expect(layer).toMatchObject({
        id: 'map-view-points-selection',
        source: 'map-view-points',
        filter: ['get', 'selected'],
        paint: {
          'circle-color': LIGHT_COLOR_SCHEME.primaryContainer,
          // Larger than the point, so it shows as a ring; hidden with plain points.
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            12,
            ['case', ['get', 'emphasized'], 11, 0],
            15,
            ['case', ['get', 'emphasized'], 11, 9],
          ],
        },
      });
    });

    it('gives the source the new points when they change', () => {
      const { rerender } = renderWithProviders(
        <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} points={POINTS} />,
      );
      loadMap();

      rerender(
        <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} points={POINTS.slice(1)} />,
      );

      expect(pointsData()).toMatchObject({ features: [{ id: 'p2' }] });
    });

    it('marks the selected point, and follows the selection when it changes', () => {
      const { rerender } = renderWithProviders(
        <MapView
          baseMap={DEFAULT_BASE_MAP}
          initialBounds={BOUNDS}
          points={POINTS}
          selectedPointId="p2"
        />,
      );
      loadMap();
      const selected = () =>
        (pointsData() as { features: { properties: { selected: boolean } }[] }).features.map(
          (feature) => feature.properties.selected,
        );

      expect(selected()).toEqual([false, true]);

      rerender(<MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} points={POINTS} />);

      expect(selected()).toEqual([false, false]);
    });

    describe('clicks', () => {
      /**
       * Renders the map with the points and fake callbacks, loads it, zooms it to `zoom`, and
       * draws point `p2` under any click.
       */
      function renderClickable(zoom: number) {
        const onMapClick = vi.fn();
        const onPointClick = vi.fn();
        const onPointDoubleClick = vi.fn();
        renderWithProviders(
          <MapView
            baseMap={DEFAULT_BASE_MAP}
            initialBounds={BOUNDS}
            points={POINTS}
            onMapClick={onMapClick}
            onPointClick={onPointClick}
            onPointDoubleClick={onPointDoubleClick}
          />,
        );
        loadMap();
        const map = FakeMapLibreMap.instances[0];
        if (map !== undefined) {
          map.zoom = zoom;
          map.renderedFeatures = [
            { layer: { id: 'map-view-points' }, properties: { id: 'p2', emphasized: true } },
          ];
        }
        return { map, onMapClick, onPointClick, onPointDoubleClick };
      }

      it('shows the hand cursor over a point that can be clicked', () => {
        const { map } = renderClickable(14);

        map?.fire('mousemove', clickEvent({ lng: -3.7, lat: 40.4 }));

        expect(map?.canvas.style.cursor).toBe('pointer');
      });

      it('shows no hand over a plain point when zoomed out, where it is hidden', () => {
        const { map } = renderClickable(10);
        if (map !== undefined) {
          map.renderedFeatures = [
            { layer: { id: 'map-view-points' }, properties: { id: 'p1', emphasized: false } },
          ];
        }

        map?.fire('mousemove', clickEvent({ lng: -3.7, lat: 40.4 }));

        expect(map?.canvas.style.cursor).toBe('');
      });

      it('reports a double-click on a point, and stops the map from zooming', () => {
        const { map, onPointDoubleClick } = renderClickable(15);
        const preventDefault = vi.fn();

        map?.fire('dblclick', { ...clickEvent({ lng: -3.9, lat: 40.0 }), preventDefault });

        expect(onPointDoubleClick).toHaveBeenCalledWith('p2');
        expect(preventDefault).toHaveBeenCalled();
      });

      it('lets the map zoom on a double-click away from the points', () => {
        const { map, onPointDoubleClick } = renderClickable(15);
        if (map !== undefined) map.renderedFeatures = [];
        const preventDefault = vi.fn();

        map?.fire('dblclick', { ...clickEvent({ lng: -3.7, lat: 40.4 }), preventDefault });

        expect(onPointDoubleClick).not.toHaveBeenCalled();
        expect(preventDefault).not.toHaveBeenCalled();
      });

      it('reports a click on a point, and not as a click on the map', () => {
        const { map, onMapClick, onPointClick } = renderClickable(15);

        map?.fire('click', clickEvent({ lng: -3.9, lat: 40.0 }));

        vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);

        expect(onPointClick).toHaveBeenCalledWith('p2');
        expect(onMapClick).not.toHaveBeenCalled();
      });

      it('reports a click on an emphasized point when zoomed out, where it is still shown', () => {
        const { map, onMapClick, onPointClick } = renderClickable(12);

        map?.fire('click', clickEvent({ lng: -3.9, lat: 40.0 }));

        vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);

        expect(onPointClick).toHaveBeenCalledWith('p2');
        expect(onMapClick).not.toHaveBeenCalled();
      });

      it('reports a click on the map when zoomed out, where plain points are hidden', () => {
        const { map, onMapClick, onPointClick } = renderClickable(12);
        if (map !== undefined) {
          map.renderedFeatures = [
            { layer: { id: 'map-view-points' }, properties: { id: 'p1', emphasized: false } },
          ];
        }

        map?.fire('click', clickEvent({ lng: -3.9, lat: 40.0 }));

        vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);

        expect(onPointClick).not.toHaveBeenCalled();
        expect(onMapClick).toHaveBeenCalledOnce();
      });

      it('reports a click on the map when no point is near it', () => {
        const { map, onMapClick, onPointClick } = renderClickable(15);
        if (map !== undefined) map.renderedFeatures = [];

        map?.fire('click', clickEvent({ lng: -3.7, lat: 40.4 }));

        vi.advanceTimersByTime(MAP_CLICK_DELAY_MS);

        expect(onPointClick).not.toHaveBeenCalled();
        expect(onMapClick).toHaveBeenCalledOnce();
      });
    });

    describe('dragging', () => {
      /** A MapLibre mouse event at pixel `x`, `y` of the map, and at `lng`, `lat`. */
      function mouseEvent(x: number, y: number, lng = -3.9, lat = 40.0) {
        return {
          ...clickEvent({ lng, lat }),
          point: { x, y },
          preventDefault: vi.fn(),
        };
      }

      /** Where the points source draws point `id`, as `[lon, lat]`. */
      function drawnAt(map: FakeMapLibreMap | undefined, id: string) {
        const data = map?.sources.get('map-view-points')?.data as {
          features: { id: string; geometry: { coordinates: number[] } }[];
        };
        return data.features.find((feature) => feature.id === id)?.geometry.coordinates;
      }

      /**
       * Renders the map with the points and a fake `onPointDragEnd`, loads it, zoomed in, and
       * draws point `p2` under the mouse.
       */
      function renderDraggable() {
        const onPointDragEnd = vi.fn();
        renderWithProviders(
          <MapView
            baseMap={DEFAULT_BASE_MAP}
            initialBounds={BOUNDS}
            points={POINTS}
            onPointDragEnd={onPointDragEnd}
          />,
        );
        loadMap();
        const map = FakeMapLibreMap.instances[0];
        if (map !== undefined) {
          map.zoom = 15;
          map.renderedFeatures = [
            { layer: { id: 'map-view-points' }, properties: { id: 'p2', emphasized: false } },
          ];
        }
        return { map, onPointDragEnd };
      }

      it('stops the map from panning when the mouse is pressed on a point', () => {
        const { map } = renderDraggable();
        const down = mouseEvent(100, 100);

        map?.fire('mousedown', down);

        expect(down.preventDefault).toHaveBeenCalled();
      });

      it('moves the point with the mouse, and reports where it is dropped', () => {
        const { map, onPointDragEnd } = renderDraggable();

        map?.fire('mousedown', mouseEvent(100, 100));
        map?.fire('mousemove', mouseEvent(120, 100, -3.8, 40.1));

        expect(drawnAt(map, 'p2')).toEqual([-3.8, 40.1]);
        expect(map?.canvas.style.cursor).toBe('grabbing');

        map?.fire('mouseup', mouseEvent(130, 100, -3.75, 40.2));

        expect(onPointDragEnd).toHaveBeenCalledWith('p2', at(-3.75, 40.2));
      });

      it('draws the point as given again once dropped', () => {
        const { map } = renderDraggable();
        const given = drawnAt(map, 'p2');

        map?.fire('mousedown', mouseEvent(100, 100));
        map?.fire('mousemove', mouseEvent(120, 100, -3.8, 40.1));
        map?.fire('mouseup', mouseEvent(120, 100, -3.8, 40.1));

        expect(drawnAt(map, 'p2')).toEqual(given);
      });

      it('does not drag a point the mouse barely moved on, which is a click', () => {
        const { map, onPointDragEnd } = renderDraggable();
        const given = drawnAt(map, 'p2');

        map?.fire('mousedown', mouseEvent(100, 100));
        map?.fire('mousemove', mouseEvent(102, 101, -3.8, 40.1));
        map?.fire('mouseup', mouseEvent(102, 101, -3.8, 40.1));

        expect(drawnAt(map, 'p2')).toEqual(given);
        expect(onPointDragEnd).not.toHaveBeenCalled();
      });

      it('puts the point back, reporting nothing, when the mouse leaves the map', () => {
        const { map, onPointDragEnd } = renderDraggable();
        const given = drawnAt(map, 'p2');

        map?.fire('mousedown', mouseEvent(100, 100));
        map?.fire('mousemove', mouseEvent(120, 100, -3.8, 40.1));
        map?.fire('mouseout', mouseEvent(500, 100));
        map?.fire('mouseup', mouseEvent(120, 100, -3.8, 40.1));

        expect(drawnAt(map, 'p2')).toEqual(given);
        expect(onPointDragEnd).not.toHaveBeenCalled();
      });

      it('lets the map pan when the mouse is pressed away from the points', () => {
        const { map } = renderDraggable();
        if (map !== undefined) map.renderedFeatures = [];
        const down = mouseEvent(100, 100);

        map?.fire('mousedown', down);

        expect(down.preventDefault).not.toHaveBeenCalled();
      });

      it('drags no point when onPointDragEnd is not given', () => {
        renderWithProviders(
          <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={BOUNDS} points={POINTS} />,
        );
        loadMap();
        const map = FakeMapLibreMap.instances[0];
        if (map !== undefined) {
          map.zoom = 15;
          map.renderedFeatures = [
            { layer: { id: 'map-view-points' }, properties: { id: 'p2', emphasized: false } },
          ];
        }
        const down = mouseEvent(100, 100);

        map?.fire('mousedown', down);

        expect(down.preventDefault).not.toHaveBeenCalled();
      });
    });
  });
});
