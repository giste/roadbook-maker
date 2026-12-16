// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import 'maplibre-gl/dist/maplibre-gl.css';
import './map-view.css';

import {
  type GeoJSONSource,
  type LngLat,
  type LngLatBoundsLike,
  MapLibreMap,
  type MapMouseEvent,
  Marker,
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
  lineAt,
  linesData,
  overlayColors,
  pointAt,
  POINTS_SOURCE,
  pointsData,
  pointsDataWithMoved,
} from './map-overlays';
import type { MapLine, MapMarker, MapPoint, MapVariant } from './map-types';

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

/**
 * How long a click on the map waits, in milliseconds, before it is reported with
 * `onMapClick`. A double-click starts with two clicks: if it comes within this time, they
 * are dropped, so a double-click only zooms.
 */
export const MAP_CLICK_DELAY_MS = 300;

/** The space left around an area the map shows, in pixels. */
const BOUNDS_PADDING = 20;

/**
 * The zoom that `focusBounds` never goes past, so that a small area, or a single point, is
 * shown with the roads around it.
 */
export const FOCUS_MAX_ZOOM = 15;

/**
 * How far the mouse must move, in pixels, with the button down on a point, before the point
 * is dragged. Less is a click, as MapLibre's own click tolerance, so a click never moves it.
 */
const POINT_DRAG_PIXELS = 3;

/** The cursor while a point is dragged, as while the map is: a closed hand. */
const CURSOR_WHILE_DRAGGING = 'grabbing';

/**
 * The cursor over a point that can be clicked: a hand, as over a link. Points are found as
 * clicks find them, with the same tolerance, so the cursor changes exactly where a click hits.
 */
const CURSOR_OVER_POINT = 'pointer';

/** The cursor over a line that can be double-clicked: an arrow with a +, to add a point. */
const CURSOR_OVER_LINE = 'copy';

/** The class MapLibre gives every marker element. */
const MARKER_CLASS = 'maplibregl-marker';

/** The classes of a marker's element, styled in `map-view.css`. */
const MARKER_ELEMENT_CLASS = 'map-marker';
const SELECTED_MARKER_ELEMENT_CLASS = 'map-marker--selected';
const EMPHASIZED_MARKER_ELEMENT_CLASS = 'map-marker--emphasized';
const VARIANT_MARKER_ELEMENT_CLASSES: Record<MapVariant, string> = {
  tentative: 'map-marker--tentative',
  attention: 'map-marker--attention',
};

/**
 * Creates the element of a marker: a circle (or a rounded square, if emphasized, drawn in
 * its `variant`) with `label` inside.
 */
function createMarkerElement(
  label: string | undefined,
  selected: boolean,
  emphasized: boolean,
  variant: MapVariant | undefined,
): HTMLElement {
  const element = document.createElement('div');
  element.classList.add(MARKER_ELEMENT_CLASS);
  if (selected) element.classList.add(SELECTED_MARKER_ELEMENT_CLASS);
  if (emphasized) element.classList.add(EMPHASIZED_MARKER_ELEMENT_CLASS);
  if (emphasized && variant !== undefined) {
    element.classList.add(VARIANT_MARKER_ELEMENT_CLASSES[variant]);
  }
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
 * A click on the map calls `onMapClick` with the clicked position after
 * {@link MAP_CLICK_DELAY_MS}, unless it is part of a double-click, which only zooms; a click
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
  const handlePointClick = useEffectEvent((id: string) => {
    onPointClick?.(id);
  });
  const handleMarkerDoubleClick = useEffectEvent((id: string) => {
    onMarkerDoubleClick?.(id);
  });
  const handlePointDoubleClick = useEffectEvent((id: string) => {
    onPointDoubleClick?.(id);
  });
  const handleLineDoubleClick = useEffectEvent((id: string, lngLat: LngLat) => {
    const position = toGeoPoint(lngLat);
    if (position !== null) onLineDoubleClick?.(id, position);
  });
  const handlePointDragEnd = useEffectEvent((id: string, lngLat: LngLat) => {
    const position = toGeoPoint(lngLat);
    if (position !== null) onPointDragEnd?.(id, position);
  });
  // Whether a point under the mouse can be dragged now.
  const canDragPoints = useEffectEvent(() => onPointDragEnd !== undefined);
  // The points as they are given, with `movedId` at `lngLat` while it is dragged, or as given
  // if absent, once it is dropped.
  const currentPointsData = useEffectEvent((moved?: { id: string; lngLat: LngLat }) =>
    moved === undefined
      ? pointsData(points ?? [], selectedPointId)
      : pointsDataWithMoved(points ?? [], selectedPointId, moved.id, moved.lngLat),
  );
  // The cursor for the mouse at `event`: over a point or a line only when they react to it.
  // An empty string leaves the map's own cursor, from map-view.css.
  const cursorAt = useEffectEvent((map: MapLibreMap, event: MapMouseEvent) => {
    const overPoint = onPointClick !== undefined || onPointDragEnd !== undefined;
    if (overPoint && pointAt(map, event) !== undefined) return CURSOR_OVER_POINT;
    if (onLineDoubleClick !== undefined && lineAt(map, event) !== undefined) {
      return CURSOR_OVER_LINE;
    }
    return '';
  });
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
    // The clicks on the map waiting for MAP_CLICK_DELAY_MS, in case a double-click follows.
    const pendingClicks = new Set<ReturnType<typeof setTimeout>>();
    const dropPendingClicks = () => {
      for (const timer of pendingClicks) clearTimeout(timer);
      pendingClicks.clear();
    };
    map.on('click', (event) => {
      // A click on a marker reaches the map too, also when a dragged marker is dropped.
      const target = event.originalEvent.target;
      if (target instanceof Element && target.closest(`.${MARKER_CLASS}`) !== null) return;
      // A click on a point selects it, so it adds nothing to the map.
      const pointId = pointAt(map, event);
      if (pointId !== undefined) {
        handlePointClick(pointId);
        return;
      }
      const { lngLat } = event;
      const timer = setTimeout(() => {
        pendingClicks.delete(timer);
        handleClick(lngLat);
      }, MAP_CLICK_DELAY_MS);
      pendingClicks.add(timer);
    });
    // The point the user pressed the mouse button on, while it is down: where it was pressed,
    // and whether it has moved past POINT_DRAG_PIXELS, which makes it a drag.
    let pointDrag: { id: string; x: number; y: number; dragging: boolean } | null = null;
    map.on('mousedown', (event) => {
      if (!canDragPoints()) return;
      const id = pointAt(map, event);
      if (id === undefined) return;
      // Stops MapLibre from panning the map while the point is dragged.
      event.preventDefault();
      pointDrag = { id, x: event.point.x, y: event.point.y, dragging: false };
    });
    // A cheap query around the mouse, as for clicks, on every move over the map.
    map.on('mousemove', (event) => {
      const drag = pointDrag;
      if (drag === null) {
        map.getCanvas().style.cursor = cursorAt(map, event);
        return;
      }
      const moved = Math.hypot(event.point.x - drag.x, event.point.y - drag.y);
      if (!drag.dragging && moved < POINT_DRAG_PIXELS) return;
      drag.dragging = true;
      map.getCanvas().style.cursor = CURSOR_WHILE_DRAGGING;
      const data = currentPointsData({ id: drag.id, lngLat: event.lngLat });
      void map.getSource<GeoJSONSource>(POINTS_SOURCE)?.setData(data);
    });
    map.on('mouseup', (event) => {
      const drag = pointDrag;
      pointDrag = null;
      if (drag?.dragging !== true) return;
      map.getCanvas().style.cursor = cursorAt(map, event);
      // Back to the points as given, in case the parent keeps the point where it was.
      void map.getSource<GeoJSONSource>(POINTS_SOURCE)?.setData(currentPointsData());
      handlePointDragEnd(drag.id, event.lngLat);
    });
    // A point dropped off the map, where the map gets no mouseup, goes back where it was.
    map.on('mouseout', () => {
      if (pointDrag?.dragging === true) {
        void map.getSource<GeoJSONSource>(POINTS_SOURCE)?.setData(currentPointsData());
      }
      pointDrag = null;
    });
    map.on('dblclick', (event) => {
      // The two clicks of a double-click are not map clicks.
      dropPendingClicks();
      // On a marker, a point or a line, a double-click is for them: preventDefault() stops
      // MapLibre from zooming in. The marker's own listener reports it. Points are drawn
      // over the lines, so they come first.
      const target = event.originalEvent.target;
      if (target instanceof Element && target.closest(`.${MARKER_CLASS}`) !== null) {
        event.preventDefault();
        return;
      }
      const pointId = pointAt(map, event);
      if (pointId !== undefined) {
        event.preventDefault();
        handlePointDoubleClick(pointId);
        return;
      }
      const lineId = lineAt(map, event);
      if (lineId === undefined) return;
      event.preventDefault();
      handleLineDoubleClick(lineId, event.lngLat);
    });

    return () => {
      dropPendingClicks();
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

  // Draws the markers. When they change, or the map is created again, the cleanup removes
  // the old markers and the effect draws them all again: simple, and cheap for tens of them.
  useEffect(() => {
    if (loadedMap === null || markers === undefined) return;
    const placed = markers.map(({ id, position, label, emphasized, variant }) => {
      const element = createMarkerElement(
        label,
        id === selectedMarkerId,
        emphasized ?? false,
        variant,
      );
      const marker = new Marker({ element, draggable })
        .setLngLat([position.lon, position.lat])
        .addTo(loadedMap);
      marker.on('dragend', () => {
        const dropped = marker.getLngLat();
        // Back where it is given, in case the parent keeps the point where it was, as for
        // points. A parent that moves it gives it its new position, which draws it again.
        marker.setLngLat([position.lon, position.lat]);
        handleDragEnd(id, dropped);
      });
      // MapLibre does not fire it after a drag.
      marker.on('click', () => {
        handleMarkerClick(id);
      });
      element.addEventListener('dblclick', () => {
        handleMarkerDoubleClick(id);
      });
      return marker;
    });
    return () => {
      for (const marker of placed) marker.remove();
    };
  }, [loadedMap, markers, draggable, selectedMarkerId]);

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
