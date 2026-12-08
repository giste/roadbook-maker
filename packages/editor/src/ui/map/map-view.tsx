// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import 'maplibre-gl/dist/maplibre-gl.css';

import { type LngLatBoundsLike, MapLibreMap, Marker, NavigationControl } from 'maplibre-gl';
import { geoPoint, type GeoPoint } from '@roadbook-maker/core';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

import { useLogger } from '../logger-context';
import type { BaseMap } from './base-maps';

/** A marker drawn on the map, identified by `id`. */
export interface MapMarker {
  readonly id: string;
  readonly position: GeoPoint;
}

/** Props of {@link MapView}. */
export interface MapViewProps {
  /** The base map drawn under everything else. */
  readonly baseMap: BaseMap;
  /** The area shown when the map opens, as `[[west, south], [east, north]]` in degrees. */
  readonly initialBounds: LngLatBoundsLike;
  /** The markers drawn on the map, if any. */
  readonly markers?: readonly MapMarker[];
  /** Called with the position the user clicked on the map, if given. */
  readonly onMapClick?: (position: GeoPoint) => void;
}

/**
 * An interactive MapLibre map that fills its parent element.
 *
 * MapLibre draws into a DOM element that React does not manage. The component renders
 * that element, creates the map in it after the first render, and removes the map when
 * the component unmounts, which frees its WebGL resources.
 *
 * MapLibre's own texts (button tooltips, the map's label for screen readers) are shown
 * in the app's language. Changing the language creates the map again.
 *
 * A click on the map calls `onMapClick` with the clicked position. `markers` are drawn once
 * the map has loaded.
 *
 * Errors that MapLibre reports (for example a style or tiles that cannot be loaded) are
 * logged through the logger of the nearest `LoggerProvider`.
 */
export function MapView({ baseMap, initialBounds, markers, onMapClick }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // The map once it has loaded, so the effect that draws the markers can use it.
  const [loadedMap, setLoadedMap] = useState<MapLibreMap | null>(null);
  const logger = useLogger();
  const t = useTranslations('map');
  // MapLibre's texts, by MapLibre's keys. useMemo keeps the same object between renders,
  // so the effect below does not create the map again unless the language changes.
  const locale = useMemo(
    () => ({
      'Map.Title': t('title'),
      'NavigationControl.ZoomIn': t('zoomIn'),
      'NavigationControl.ZoomOut': t('zoomOut'),
      'NavigationControl.ResetBearing': t('resetBearing'),
      'AttributionControl.ToggleAttribution': t('toggleAttribution'),
    }),
    [t],
  );
  // An effect event always sees the latest props, but is not a dependency of the effect, so
  // a new `onMapClick` on each render does not create the map again.
  const handleClick = useEffectEvent((lng: number, lat: number) => {
    const position = geoPoint({ lon: lng, lat });
    if (!position.ok) {
      // MapLibre gives a wrapped longitude and a latitude within the map, so this is a bug.
      logger.error('Map click outside valid coordinates', { lng, lat });
      return;
    }
    onMapClick?.(position.value);
  });

  useEffect(() => {
    const container = containerRef.current;
    if (container === null) return;

    const map = new MapLibreMap({
      container,
      style: baseMap.styleUrl,
      bounds: initialBounds,
      // Leave some space around the initial area.
      fitBoundsOptions: { padding: 20 },
      locale,
    });
    // Zoom buttons and a compass that resets the rotation.
    map.addControl(new NavigationControl(), 'top-right');
    map.on('error', (event) => {
      logger.error('Map error', event.error);
    });
    map.on('load', () => {
      setLoadedMap(map);
    });
    map.on('click', (event) => {
      // Past the antimeridian the map repeats the world, and longitudes go beyond ±180.
      // wrap() brings them back into range.
      const { lng, lat } = event.lngLat.wrap();
      handleClick(lng, lat);
    });

    return () => {
      setLoadedMap(null);
      map.remove();
    };
    // The map is created again only if the base map, the initial area or the language
    // changes.
    // TODO: switch styles with map.setStyle() instead, when the layer selector is added.
  }, [baseMap.styleUrl, initialBounds, locale, logger]);

  // Draws the markers. When they change, or the map is created again, the cleanup removes
  // the old markers and the effect draws them all again: simple, and cheap for tens of them.
  useEffect(() => {
    if (loadedMap === null || markers === undefined) return;
    const placed = markers.map(({ position }) =>
      new Marker().setLngLat([position.lon, position.lat]).addTo(loadedMap),
    );
    return () => {
      for (const marker of placed) marker.remove();
    };
  }, [loadedMap, markers]);

  return <div ref={containerRef} className="map-view" data-testid="map-view" />;
}
