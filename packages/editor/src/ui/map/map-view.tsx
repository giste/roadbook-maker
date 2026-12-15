// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import 'maplibre-gl/dist/maplibre-gl.css';
import './map-view.css';

import { type ColorScheme, DARK_COLOR_SCHEME, LIGHT_COLOR_SCHEME } from '@giste/theme';
import {
  type ExpressionSpecification,
  type FilterSpecification,
  type GeoJSONSource,
  type LineLayerSpecification,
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

/**
 * How an emphasized marker or point is drawn, besides being emphasized:
 * - `tentative`: hollow, for one that is not decided yet.
 * - `attention`: in the warning color, for one the user should check.
 */
export type MapVariant = 'tentative' | 'attention';

/** A marker drawn on the map, identified by `id`. */
export interface MapMarker {
  readonly id: string;
  readonly position: GeoPoint;
  /** A short text shown inside the marker, such as its number. */
  readonly label?: string;
  /** Drawn as a rounded square instead of a circle, for markers that matter more. */
  readonly emphasized?: boolean;
  /** How it is drawn if it is emphasized; ignored otherwise. */
  readonly variant?: MapVariant;
}

/** A line drawn on the map, identified by `id`. */
export interface MapLine {
  readonly id: string;
  /** Its points, in order. */
  readonly coordinates: readonly GeoPoint[];
  /** Drawn dashed and thinner, for example for a line that is not final yet. */
  readonly dashed?: boolean;
}

/**
 * A small point drawn on the map, identified by `id`, shown only when zoomed in unless it is
 * emphasized.
 */
export interface MapPoint {
  readonly id: string;
  readonly position: GeoPoint;
  /** Drawn filled, over the others and at every zoom, for points that matter more. */
  readonly emphasized?: boolean;
  /** How it is drawn if it is emphasized; ignored otherwise. */
  readonly variant?: MapVariant;
}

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

/** The GeoJSON source of the lines, and its layers. */
const LINES_SOURCE = 'map-view-lines';
const LINES_CASING_LAYER = 'map-view-lines-casing';
const LINES_LAYER = 'map-view-lines';
const DASHED_LINES_LAYER = 'map-view-lines-dashed';

/** The GeoJSON source of the points, and its layer. */
const POINTS_SOURCE = 'map-view-points';
const POINTS_LAYER = 'map-view-points';
const POINTS_SELECTION_LAYER = 'map-view-points-selection';

/** The zoom up to which the points are hidden, and from which they are full size. */
const POINTS_HIDDEN_UP_TO_ZOOM = 12;
const POINTS_FULL_SIZE_FROM_ZOOM = 15;

/**
 * How far from a point, in pixels, a click still hits it. The points are small, so a click
 * near one counts.
 */
const POINT_HIT_PIXELS = 6;

/**
 * How far the mouse must move, in pixels, with the button down on a point, before the point
 * is dragged. Less is a click, as MapLibre's own click tolerance, so a click never moves it.
 */
const POINT_DRAG_PIXELS = 3;

/** The cursor while a point is dragged, as while the map is: a closed hand. */
const CURSOR_WHILE_DRAGGING = 'grabbing';

/** How far from a line, in pixels, a double-click still hits it. */
const LINE_HIT_PIXELS = 4;

/**
 * The cursor over a point that can be clicked: a hand, as over a link. Points are found as
 * clicks find them, with the same tolerance, so the cursor changes exactly where a click hits.
 */
const CURSOR_OVER_POINT = 'pointer';

/** The cursor over a line that can be double-clicked: an arrow with a +, to add a point. */
const CURSOR_OVER_LINE = 'copy';

/**
 * A MapLibre expression for a value that changes with the zoom: `hidden` up to
 * {@link POINTS_HIDDEN_UP_TO_ZOOM}, `shown` from {@link POINTS_FULL_SIZE_FROM_ZOOM}, and in
 * proportion in between. MapLibre evaluates it while drawing.
 */
function byZoom(
  hidden: number | ExpressionSpecification,
  shown: number | ExpressionSpecification,
): ExpressionSpecification {
  return [
    'interpolate',
    ['linear'],
    ['zoom'],
    POINTS_HIDDEN_UP_TO_ZOOM,
    hidden,
    POINTS_FULL_SIZE_FROM_ZOOM,
    shown,
  ];
}

/**
 * The colors of what MapView draws with MapLibre, in the roles of the map's color scheme,
 * which can differ from the app's. MapLibre needs color values, not CSS variables.
 */
interface OverlayColors {
  /** The lines, and the emphasized points: primary (bock in light, tripel in dark). */
  readonly line: string;
  /** The casing that sets a line apart from the map: dark on a light map, light on a dark one. */
  readonly casing: string;
  /** The fill of the hollow points: primary's content color. */
  readonly onLine: string;
  /**
   * The ring around what is selected, a point or a marker: the primary container. Selection
   * is a ring, never a change of fill or shape, so it never hides what the point is.
   */
  readonly selection: string;
  /** The fill of the emphasized points in the `attention` variant: the warning role. */
  readonly attention: string;
}

/** The palette of each map color scheme. */
const MAP_PALETTES: Record<MapColorScheme, ColorScheme> = {
  light: LIGHT_COLOR_SCHEME,
  dark: DARK_COLOR_SCHEME,
};

/** The {@link OverlayColors} of a map color scheme. */
function overlayColors(scheme: MapColorScheme): OverlayColors {
  const palette = MAP_PALETTES[scheme];
  return {
    line: palette.primary,
    casing: palette.onSurface,
    onLine: palette.onPrimary,
    selection: palette.primaryContainer,
    attention: palette.secondary,
  };
}

/** A MapLibre expression that is `emphasized` for the emphasized points and `plain` for the rest. */
function ifEmphasized(
  emphasized: string | number | ExpressionSpecification,
  plain: string | number,
): ExpressionSpecification {
  return ['case', ['get', 'emphasized'], emphasized, plain];
}

/**
 * A MapLibre expression that is the value for the point's variant: `tentative`,
 * `attention`, or `none` for an emphasized point with no variant. Used for emphasized
 * points, inside {@link ifEmphasized}.
 */
function byVariant(
  none: string | number,
  tentative: string | number,
  attention: string | number,
): ExpressionSpecification {
  return ['match', ['get', 'variant'], 'tentative', tentative, 'attention', attention, none];
}

/**
 * The lines as a GeoJSON feature collection, with `[lon, lat]` positions. MapLibre keeps
 * only numeric feature ids, so the id is also a property, which a click can read.
 */
function linesData(lines: readonly MapLine[]) {
  return {
    type: 'FeatureCollection' as const,
    features: lines.map((line) => ({
      type: 'Feature' as const,
      id: line.id,
      properties: { id: line.id, dashed: line.dashed ?? false },
      geometry: {
        type: 'LineString' as const,
        coordinates: line.coordinates.map(({ lon, lat }) => [lon, lat]),
      },
    })),
  };
}

/**
 * The points as a GeoJSON feature collection, with `[lon, lat]` positions. MapLibre keeps
 * only numeric feature ids, so the id is also a property, which a click can read.
 */
function pointsData(points: readonly MapPoint[], selectedId: string | undefined) {
  return {
    type: 'FeatureCollection' as const,
    features: points.map((point) => ({
      type: 'Feature' as const,
      id: point.id,
      properties: {
        id: point.id,
        selected: point.id === selectedId,
        emphasized: point.emphasized ?? false,
        variant: point.variant ?? 'none',
      },
      geometry: {
        type: 'Point' as const,
        coordinates: [point.position.lon, point.position.lat],
      },
    })),
  };
}

/**
 * {@link pointsData}, with the point `movedId` at `lngLat` instead, while the user drags it.
 */
function pointsDataWithMoved(
  points: readonly MapPoint[],
  selectedId: string | undefined,
  movedId: string,
  lngLat: LngLat,
) {
  const data = pointsData(points, selectedId);
  return {
    ...data,
    features: data.features.map((feature) =>
      feature.id === movedId
        ? { ...feature, geometry: { ...feature.geometry, coordinates: [lngLat.lng, lngLat.lat] } }
        : feature,
    ),
  };
}

/**
 * Adds the sources and the layers of the lines and the points to a map that has loaded,
 * in drawing order: the lines first, then the points over them.
 */
function addOverlayLayers(
  map: MapLibreMap,
  lines: readonly MapLine[],
  points: readonly MapPoint[],
  selectedPointId: string | undefined,
  colors: OverlayColors,
): void {
  map.addSource(LINES_SOURCE, { type: 'geojson', data: linesData(lines) });
  map.addSource(POINTS_SOURCE, { type: 'geojson', data: pointsData(points, selectedPointId) });
  const solid: FilterSpecification = ['!', ['get', 'dashed']];
  // Rounded joins and ends, so the line looks continuous where segments meet.
  const layout: LineLayerSpecification['layout'] = { 'line-join': 'round', 'line-cap': 'round' };
  map.addLayer({
    id: LINES_CASING_LAYER,
    type: 'line',
    source: LINES_SOURCE,
    filter: solid,
    layout,
    paint: { 'line-color': colors.casing, 'line-width': 8 },
  });
  map.addLayer({
    id: LINES_LAYER,
    type: 'line',
    source: LINES_SOURCE,
    filter: solid,
    layout,
    paint: { 'line-color': colors.line, 'line-width': 5 },
  });
  map.addLayer({
    id: DASHED_LINES_LAYER,
    type: 'line',
    source: LINES_SOURCE,
    filter: ['get', 'dashed'],
    paint: { 'line-color': colors.line, 'line-width': 3, 'line-dasharray': [2, 2] },
  });
  // The selection: a larger circle under the selected point only, which shows as a ring
  // around it. Shown, like the point, at every zoom if emphasized, else when zoomed in.
  map.addLayer({
    id: POINTS_SELECTION_LAYER,
    type: 'circle',
    source: POINTS_SOURCE,
    filter: ['get', 'selected'],
    paint: {
      'circle-color': colors.selection,
      'circle-radius': byZoom(ifEmphasized(11, 0), ifEmphasized(11, 9)),
    },
  });
  // Light dots with a border in the line's color, so they read as points on the line, shown
  // when zoomed in. Emphasized points are filled with the line's color, like the markers,
  // and shown at every zoom; the sort key draws them over the plain ones. Tentative ones
  // are hollow; attention ones are filled with the warning color.
  map.addLayer({
    id: POINTS_LAYER,
    type: 'circle',
    source: POINTS_SOURCE,
    layout: { 'circle-sort-key': ifEmphasized(1, 0) },
    paint: {
      'circle-color': ifEmphasized(
        byVariant(colors.line, colors.onLine, colors.attention),
        colors.onLine,
      ),
      'circle-radius': byZoom(ifEmphasized(6, 0), ifEmphasized(6, 4)),
      'circle-stroke-color': ifEmphasized(
        byVariant(colors.casing, colors.line, colors.casing),
        colors.line,
      ),
      'circle-stroke-width': byZoom(ifEmphasized(2, 0), ifEmphasized(2, 1.5)),
    },
  });
}

/**
 * The id of the point drawn near a click, or `undefined` if there is none. Up to
 * {@link POINTS_HIDDEN_UP_TO_ZOOM} only the emphasized points are shown, so only they can
 * be hit there.
 */
function pointAt(map: MapLibreMap, event: MapMouseEvent): string | undefined {
  if (map.getLayer(POINTS_LAYER) === undefined) return undefined;
  const plainShown = map.getZoom() > POINTS_HIDDEN_UP_TO_ZOOM;
  const { x, y } = event.point;
  // A small square around the click, so a click near a point hits it.
  const hits = map.queryRenderedFeatures(
    [
      [x - POINT_HIT_PIXELS, y - POINT_HIT_PIXELS],
      [x + POINT_HIT_PIXELS, y + POINT_HIT_PIXELS],
    ],
    { layers: [POINTS_LAYER] },
  );
  const hit = hits.find((feature) => plainShown || feature.properties.emphasized === true);
  const id: unknown = hit?.properties.id;
  return typeof id === 'string' ? id : undefined;
}

/** The id of the line drawn near a click, or `undefined` if there is none. */
function lineAt(map: MapLibreMap, event: MapMouseEvent): string | undefined {
  if (map.getLayer(LINES_LAYER) === undefined) return undefined;
  const { x, y } = event.point;
  // A small square around the click, so a click near a line hits it.
  const hits = map.queryRenderedFeatures(
    [
      [x - LINE_HIT_PIXELS, y - LINE_HIT_PIXELS],
      [x + LINE_HIT_PIXELS, y + LINE_HIT_PIXELS],
    ],
    { layers: [LINES_LAYER, DASHED_LINES_LAYER] },
  );
  const id: unknown = hits[0]?.properties.id;
  return typeof id === 'string' ? id : undefined;
}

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
