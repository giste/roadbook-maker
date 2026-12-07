// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import 'maplibre-gl/dist/maplibre-gl.css';

import { type LngLatBoundsLike, MapLibreMap, NavigationControl } from 'maplibre-gl';
import { useEffect, useRef } from 'react';

import { useLogger } from '../logger-context';
import type { BaseMap } from './base-maps';

/** Props of {@link MapView}. */
export interface MapViewProps {
  /** The base map drawn under everything else. */
  readonly baseMap: BaseMap;
  /** The area shown when the map opens, as `[[west, south], [east, north]]` in degrees. */
  readonly initialBounds: LngLatBoundsLike;
}

/**
 * An interactive MapLibre map that fills its parent element.
 *
 * MapLibre draws into a DOM element that React does not manage. The component renders
 * that element, creates the map in it after the first render, and removes the map when
 * the component unmounts, which frees its WebGL resources.
 *
 * Errors that MapLibre reports (for example a style or tiles that cannot be loaded) are
 * logged through the logger of the nearest `LoggerProvider`.
 */
export function MapView({ baseMap, initialBounds }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const logger = useLogger();

  useEffect(() => {
    const container = containerRef.current;
    if (container === null) return;

    const map = new MapLibreMap({
      container,
      style: baseMap.styleUrl,
      bounds: initialBounds,
      // Leave some space around the initial area.
      fitBoundsOptions: { padding: 20 },
    });
    // Zoom buttons and a compass that resets the rotation.
    map.addControl(new NavigationControl(), 'top-right');
    map.on('error', (event) => {
      logger.error('Map error', event.error);
    });

    return () => {
      map.remove();
    };
    // The map is created again only if the base map or the initial area changes.
    // TODO: switch styles with map.setStyle() instead, when the layer selector is added.
  }, [baseMap.styleUrl, initialBounds, logger]);

  return <div ref={containerRef} className="map-view" data-testid="map-view" />;
}
