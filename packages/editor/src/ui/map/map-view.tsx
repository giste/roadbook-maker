// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import 'maplibre-gl/dist/maplibre-gl.css';
import './map-view.css';

import { LIGHT_COLOR_SCHEME } from '@giste/theme';
import {
  type FilterSpecification,
  type GeoJSONSource,
  type LineLayerSpecification,
  type LngLat,
  type LngLatBoundsLike,
  MapLibreMap,
  Marker,
  NavigationControl,
} from 'maplibre-gl';
import { geoPoint, type GeoPoint } from '@roadbook-maker/core';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

import { useLogger } from '../logger-context';
import type { BaseMap } from './base-maps';

/** A marker drawn on the map, identified by `id`. */
export interface MapMarker {
  readonly id: string;
  readonly position: GeoPoint;
  /** A short text shown inside the marker, such as its number. */
  readonly label?: string;
}

/** A line drawn on the map, identified by `id`. */
export interface MapLine {
  readonly id: string;
  /** Its points, in order. */
  readonly coordinates: readonly GeoPoint[];
  /** Drawn dashed and thinner, for example for a line that is not final yet. */
  readonly dashed?: boolean;
}

/** Props of {@link MapView}. */
export interface MapViewProps {
  /** The base map drawn under everything else. */
  readonly baseMap: BaseMap;
  /** The area shown when the map opens, as `[[west, south], [east, north]]` in degrees. */
  readonly initialBounds: LngLatBoundsLike;
  /** The markers drawn on the map, if any. */
  readonly markers?: readonly MapMarker[];
  /** The lines drawn on the map, under the markers, if any. */
  readonly lines?: readonly MapLine[];
  /** The id of the marker drawn as selected, if any. */
  readonly selectedMarkerId?: string;
  /** Called with the position the user clicked on the map, if given. */
  readonly onMapClick?: (position: GeoPoint) => void;
  /**
   * Called with a marker's id and new position when the user drops it after dragging it.
   * Markers can be dragged only when it is given.
   */
  readonly onMarkerDragEnd?: (id: string, position: GeoPoint) => void;
  /** Called with a marker's id when the user clicks it (not when they drag it). */
  readonly onMarkerClick?: (id: string) => void;
}

/** The GeoJSON source of the lines, and its layers. */
const LINES_SOURCE = 'map-view-lines';
const LINES_CASING_LAYER = 'map-view-lines-casing';
const LINES_LAYER = 'map-view-lines';
const DASHED_LINES_LAYER = 'map-view-lines-dashed';

/**
 * The colors of the lines. The base maps are light whatever the app's color scheme, so they
 * use the light scheme's primary, with its content color as a casing that sets the line
 * apart from the roads under it.
 */
const LINE_COLOR = LIGHT_COLOR_SCHEME.primary;
const LINE_CASING_COLOR = LIGHT_COLOR_SCHEME.onPrimary;

/** The lines as a GeoJSON feature collection, with `[lon, lat]` positions. */
function linesData(lines: readonly MapLine[]) {
  return {
    type: 'FeatureCollection' as const,
    features: lines.map((line) => ({
      type: 'Feature' as const,
      id: line.id,
      properties: { dashed: line.dashed ?? false },
      geometry: {
        type: 'LineString' as const,
        coordinates: line.coordinates.map(({ lon, lat }) => [lon, lat]),
      },
    })),
  };
}

/** Adds the source and the layers of the lines to a map that has loaded. */
function addLineLayers(map: MapLibreMap, lines: readonly MapLine[]): void {
  map.addSource(LINES_SOURCE, { type: 'geojson', data: linesData(lines) });
  const solid: FilterSpecification = ['!', ['get', 'dashed']];
  // Rounded joins and ends, so the line looks continuous where segments meet.
  const layout: LineLayerSpecification['layout'] = { 'line-join': 'round', 'line-cap': 'round' };
  map.addLayer({
    id: LINES_CASING_LAYER,
    type: 'line',
    source: LINES_SOURCE,
    filter: solid,
    layout,
    paint: { 'line-color': LINE_CASING_COLOR, 'line-width': 8 },
  });
  map.addLayer({
    id: LINES_LAYER,
    type: 'line',
    source: LINES_SOURCE,
    filter: solid,
    layout,
    paint: { 'line-color': LINE_COLOR, 'line-width': 5 },
  });
  map.addLayer({
    id: DASHED_LINES_LAYER,
    type: 'line',
    source: LINES_SOURCE,
    filter: ['get', 'dashed'],
    paint: { 'line-color': LINE_COLOR, 'line-width': 3, 'line-dasharray': [2, 2] },
  });
}

/** The class MapLibre gives every marker element. */
const MARKER_CLASS = 'maplibregl-marker';

/** The classes of a marker's element, styled in `map-view.css`. */
const MARKER_ELEMENT_CLASS = 'map-marker';
const SELECTED_MARKER_ELEMENT_CLASS = 'map-marker--selected';

/** Creates the element of a marker: a circle with `label` inside. */
function createMarkerElement(label: string | undefined, selected: boolean): HTMLElement {
  const element = document.createElement('div');
  element.classList.add(MARKER_ELEMENT_CLASS);
  if (selected) element.classList.add(SELECTED_MARKER_ELEMENT_CLASS);
  element.textContent = label ?? '';
  return element;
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
 * A click on the map calls `onMapClick` with the clicked position; a click on a marker does
 * not. `markers` are drawn once the map has loaded, as circles with their label, the
 * selected one in red. Clicking a
 * marker calls `onMarkerClick`. Dropping a dragged marker calls `onMarkerDragEnd`; the
 * parent then gives the marker its new position.
 *
 * Errors that MapLibre reports (for example a style or tiles that cannot be loaded) are
 * logged through the logger of the nearest `LoggerProvider`.
 */
export function MapView({
  baseMap,
  initialBounds,
  markers,
  lines,
  selectedMarkerId,
  onMapClick,
  onMarkerDragEnd,
  onMarkerClick,
}: MapViewProps) {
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
  const draggable = onMarkerDragEnd !== undefined;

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

  // Effect events always see the latest props, but are not dependencies of the effects, so
  // new callbacks on each render do not create the map or the markers again.
  const handleClick = useEffectEvent((lngLat: LngLat) => {
    const position = toGeoPoint(lngLat);
    if (position !== null) onMapClick?.(position);
  });
  const handleDragEnd = useEffectEvent((id: string, lngLat: LngLat) => {
    const position = toGeoPoint(lngLat);
    if (position !== null) onMarkerDragEnd?.(id, position);
  });
  const handleMarkerClick = useEffectEvent((id: string) => {
    onMarkerClick?.(id);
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
      // A click on a marker reaches the map too, also when a dragged marker is dropped.
      const target = event.originalEvent.target;
      if (target instanceof Element && target.closest(`.${MARKER_CLASS}`) !== null) return;
      handleClick(event.lngLat);
    });

    return () => {
      setLoadedMap(null);
      map.remove();
    };
    // The map is created again only if the base map, the initial area or the language
    // changes.
    // TODO: switch styles with map.setStyle() instead, when the layer selector is added.
  }, [baseMap.styleUrl, initialBounds, locale, logger]);

  // Draws the lines: adds their source and layers the first time, and gives the source the
  // new lines afterwards. A map created again has neither, so they are added to it.
  useEffect(() => {
    if (loadedMap === null || lines === undefined) return;
    const source = loadedMap.getSource<GeoJSONSource>(LINES_SOURCE);
    if (source === undefined) {
      addLineLayers(loadedMap, lines);
    } else {
      void source.setData(linesData(lines));
    }
  }, [loadedMap, lines]);

  // Draws the markers. When they change, or the map is created again, the cleanup removes
  // the old markers and the effect draws them all again: simple, and cheap for tens of them.
  useEffect(() => {
    if (loadedMap === null || markers === undefined) return;
    const placed = markers.map(({ id, position, label }) => {
      const element = createMarkerElement(label, id === selectedMarkerId);
      const marker = new Marker({ element, draggable })
        .setLngLat([position.lon, position.lat])
        .addTo(loadedMap);
      marker.on('dragend', () => {
        handleDragEnd(id, marker.getLngLat());
      });
      // MapLibre does not fire it after a drag.
      marker.on('click', () => {
        handleMarkerClick(id);
      });
      return marker;
    });
    return () => {
      for (const marker of placed) marker.remove();
    };
  }, [loadedMap, markers, draggable, selectedMarkerId]);

  return <div ref={containerRef} className="map-view" data-testid="map-view" />;
}
