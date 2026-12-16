// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import 'maplibre-gl/dist/maplibre-gl.css';
import './map-view.css';

import {
  type GeoJSONSource,
  type LngLat,
  type LngLatBoundsLike,
  MapLibreMap,
  NavigationControl,
} from 'maplibre-gl';
import { geoPoint, type GeoPoint } from '@roadbook-maker/core';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

import { useLogger } from '../logger-context';
import { type BaseMap, type MapColorScheme, styleUrlFor } from './base-maps';
import {
  addOverlayLayers,
  LINES_SOURCE,
  linesData,
  overlayColors,
  POINTS_SOURCE,
  pointsData,
} from './map-overlays';
import type { MapLine, MapMarker, MapPoint } from './map-types';
import { useMapInteractions } from './use-map-interactions';
import { useMapMarkers } from './use-map-markers';

/** Props of {@link MapView}. */
export interface MapViewProps {
  /** The base map drawn under everything else. */
  readonly baseMap: BaseMap;
  /**
   * Whether the map is drawn light or dark: light if absent. The base map's dark style is
   * used in the dark scheme, if it has one. Changing it, or the base map, switches the style
   * of the same map, which keeps its view.
   */
  readonly colorScheme?: MapColorScheme;
  /** The area shown when the map opens, as `[[west, south], [east, north]]` in degrees. */
  readonly initialBounds: LngLatBoundsLike;
  /**
   * An area to show, as `initialBounds`: the map moves to it once loaded, and again each time
   * a new value is given (a new object, even with the same corners), without being created
   * again. It does not zoom in past {@link FOCUS_MAX_ZOOM}.
   */
  readonly focusBounds?: LngLatBoundsLike;
  /** The markers drawn on the map, if any. */
  readonly markers?: readonly MapMarker[];
  /** The lines drawn on the map, under the markers, if any. */
  readonly lines?: readonly MapLine[];
  /**
   * Small points drawn over the lines and under the markers, if any. They grow with the
   * zoom, and are hidden when zoomed out, where there would be too many to see the lines.
   */
  readonly points?: readonly MapPoint[];
  /** The id of the marker drawn as selected, if any. */
  readonly selectedMarkerId?: string;
  /** The id of the point drawn as selected, if any. */
  readonly selectedPointId?: string;
  /** Called with the position the user clicked on the map, if given. */
  readonly onMapClick?: (position: GeoPoint) => void;
  /**
   * Called with a marker's id and new position when the user drops it after dragging it.
   * Markers can be dragged only when it is given. The marker goes back to its position until
   * the parent gives it the new one, so a parent that does not move it, for example while it
   * asks the user, leaves it where it was.
   */
  readonly onMarkerDragEnd?: (id: string, position: GeoPoint) => void;
  /** Called with a marker's id when the user clicks it (not when they drag it). */
  readonly onMarkerClick?: (id: string) => void;
  /**
   * Called with a point's id when the user clicks it, instead of `onMapClick`. Points can
   * be clicked only where they are shown, when zoomed in.
   */
  readonly onPointClick?: (id: string) => void;
  /** Called with a marker's id when the user double-clicks it. The map does not zoom. */
  readonly onMarkerDoubleClick?: (id: string) => void;
  /**
   * Called with a point's id when the user double-clicks it, where it is shown. The map
   * does not zoom.
   */
  readonly onPointDoubleClick?: (id: string) => void;
  /**
   * Called with a line's id and the double-clicked position when the user double-clicks
   * the line away from its points and markers. The map does not zoom. The position is
   * where the user clicked, near the line, not exactly on it.
   */
  readonly onLineDoubleClick?: (id: string, position: GeoPoint) => void;
  /**
   * Called with a point's id and new position when the user drops it after dragging it,
   * where it is shown. Points can be dragged only when it is given. While it is dragged, only
   * the point moves; the parent then gives it its new position, with the lines.
   */
  readonly onPointDragEnd?: (id: string, position: GeoPoint) => void;
}

/** The space left around an area the map shows, in pixels. */
const BOUNDS_PADDING = 20;

/**
 * The zoom that `focusBounds` never goes past, so that a small area, or a single point, is
 * shown with the roads around it.
 */
export const FOCUS_MAX_ZOOM = 15;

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
 * A click on the map calls `onMapClick` with the clicked position after
 * `MAP_CLICK_DELAY_MS` (`use-map-interactions.ts`), unless it is part of a double-click, which only zooms; a click
 * on a marker does not call it. `markers` are drawn once the map has loaded, as circles with their label, the
 * selected one highlighted. Clicking a marker calls `onMarkerClick`; clicking a point,
 * where they are shown, calls `onPointClick` instead of `onMapClick`. Double-clicking a
 * marker or a point calls `onMarkerDoubleClick` or `onPointDoubleClick`, and double-clicking
 * a line elsewhere calls `onLineDoubleClick`; none of them zooms.
 * Dropping a dragged marker calls `onMarkerDragEnd`, and a dragged point `onPointDragEnd`;
 * the parent then gives it its new position.
 *
 * Errors that MapLibre reports (for example a style or tiles that cannot be loaded) are
 * logged through the logger of the nearest `LoggerProvider`.
 */
export function MapView({
  baseMap,
  colorScheme = 'light',
  initialBounds,
  focusBounds,
  markers,
  lines,
  points,
  selectedMarkerId,
  selectedPointId,
  onMapClick,
  onMarkerDragEnd,
  onMarkerClick,
  onPointClick,
  onMarkerDoubleClick,
  onPointDoubleClick,
  onLineDoubleClick,
  onPointDragEnd,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // The map once it has loaded, so the effect that draws the markers can use it.
  const [loadedMap, setLoadedMap] = useState<MapLibreMap | null>(null);
  // How many styles the map has loaded. A new style has none of the lines and points, so
  // the effect that draws them runs again each time one loads.
  const [styleLoads, setStyleLoads] = useState(0);
  // The style and scheme the map was last given (`styleKey`), so it is not given them again.
  const appliedStyleRef = useRef<string | null>(null);
  // True from setStyle() until the new style loads: nothing can be added to it meanwhile.
  // Not MapLibre's isStyleLoaded(), which also waits for the tiles.
  const styleLoadingRef = useRef(false);
  const styleUrl = styleUrlFor(baseMap, colorScheme);
  // The scheme too, so a base map with no dark style still loads again, and its lines and
  // points are added again in the new scheme's colors.
  const styleKey = `${styleUrl} ${colorScheme}`;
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

  /** Turns a MapLibre position into a GeoPoint, or logs why it cannot and returns null. */
  function toGeoPoint(lngLat: LngLat): GeoPoint | null {
    // Past the antimeridian the map repeats the world, and longitudes go beyond ±180.
    // wrap() brings them back into range.
    const { lng, lat } = lngLat.wrap();
    const position = geoPoint({ lon: lng, lat });
    if (!position.ok) {
      // MapLibre gives a latitude within the map, so this is a bug.
      logger.error('Map position outside valid coordinates', { lng, lat });
      return null;
    }
    return position.value;
  }

  // The style to create the map with. An effect event, so a new style is not a reason to
  // create the map again: the effect below switches it instead.
  const currentStyle = useEffectEvent(() => ({ styleUrl, styleKey }));
  // The colors to draw the lines and points with, when they are added to a style.
  const currentOverlayColors = useEffectEvent(() => overlayColors(colorScheme));

  useEffect(() => {
    const container = containerRef.current;
    if (container === null) return;

    const { styleUrl: style, styleKey: key } = currentStyle();
    appliedStyleRef.current = key;
    styleLoadingRef.current = false;
    const map = new MapLibreMap({
      container,
      style,
      bounds: initialBounds,
      // Leave some space around the initial area.
      fitBoundsOptions: { padding: BOUNDS_PADDING },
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
    // Fired for the first style, before `load`, and for each style given with setStyle().
    map.on('style.load', () => {
      styleLoadingRef.current = false;
      setStyleLoads((count) => count + 1);
    });
    return () => {
      setLoadedMap(null);
      map.remove();
    };
    // The map is created again only if the initial area or the language changes.
  }, [initialBounds, locale, logger]);

  // Switches the style when the base map or the color scheme changes. `diff: false` loads
  // the new style whole, so it fires `style.load`, after which the lines and points are
  // added to it again. The view and the markers, which are not part of the style, stay.
  useEffect(() => {
    if (loadedMap === null || appliedStyleRef.current === styleKey) return;
    appliedStyleRef.current = styleKey;
    styleLoadingRef.current = true;
    loadedMap.setStyle(styleUrl, { diff: false });
  }, [loadedMap, styleKey, styleUrl]);

  // Moves the map to focusBounds once it has loaded, and each time it changes. A map
  // created again moves there too.
  useEffect(() => {
    if (loadedMap === null || focusBounds === undefined) return;
    loadedMap.fitBounds(focusBounds, { padding: BOUNDS_PADDING, maxZoom: FOCUS_MAX_ZOOM });
  }, [loadedMap, focusBounds]);

  // Draws the lines and the points: adds their sources and layers the first time, and gives
  // the sources the new data afterwards. A map created again has none, so they are added
  // to it. One effect for both, so the points are always added after the lines, over them.
  useEffect(() => {
    // While a new style loads, nothing can be added to it: `style.load` runs this again.
    if (loadedMap === null || styleLoadingRef.current) return;
    const currentLines = lines ?? [];
    const currentPoints = points ?? [];
    const linesSource = loadedMap.getSource<GeoJSONSource>(LINES_SOURCE);
    const pointsSource = loadedMap.getSource<GeoJSONSource>(POINTS_SOURCE);
    if (linesSource === undefined || pointsSource === undefined) {
      addOverlayLayers(
        loadedMap,
        currentLines,
        currentPoints,
        selectedPointId,
        currentOverlayColors(),
      );
      return;
    }
    void linesSource.setData(linesData(currentLines));
    void pointsSource.setData(pointsData(currentPoints, selectedPointId));
  }, [loadedMap, styleLoads, lines, points, selectedPointId]);

  useMapInteractions(loadedMap, points, selectedPointId, {
    onMapClick:
      onMapClick === undefined
        ? undefined
        : (lngLat) => {
            const position = toGeoPoint(lngLat);
            if (position !== null) onMapClick(position);
          },
    onPointClick,
    onPointDoubleClick,
    onLineDoubleClick:
      onLineDoubleClick === undefined
        ? undefined
        : (id, lngLat) => {
            const position = toGeoPoint(lngLat);
            if (position !== null) onLineDoubleClick(id, position);
          },
    onPointDragEnd:
      onPointDragEnd === undefined
        ? undefined
        : (id, lngLat) => {
            const position = toGeoPoint(lngLat);
            if (position !== null) onPointDragEnd(id, position);
          },
  });

  useMapMarkers(loadedMap, markers, selectedMarkerId, {
    onDragEnd:
      onMarkerDragEnd === undefined
        ? undefined
        : (id, lngLat) => {
            const position = toGeoPoint(lngLat);
            if (position !== null) onMarkerDragEnd(id, position);
          },
    onClick: onMarkerClick,
    onDoubleClick: onMarkerDoubleClick,
  });

  // The scheme also picks the markers' colors, in map-view.css.
  return (
    <div
      ref={containerRef}
      className="map-view"
      data-map-color-scheme={colorScheme}
      data-testid="map-view"
    />
  );
}
