// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { type ColorScheme, DARK_COLOR_SCHEME, LIGHT_COLOR_SCHEME } from '@giste/theme';
import type {
  ExpressionSpecification,
  FilterSpecification,
  LineLayerSpecification,
  LngLat,
  MapLibreMap,
  MapMouseEvent,
} from 'maplibre-gl';

import type { MapColorScheme } from './base-maps';
import type { MapLine, MapPoint } from './map-types';

// What MapView draws with MapLibre's own layers, the lines and the points: their GeoJSON
// data, their layers and colors, and finding which one is under a click. Plain functions,
// with no React.

/** The GeoJSON source of the lines, and its layers. */
export const LINES_SOURCE = 'map-view-lines';
const LINES_CASING_LAYER = 'map-view-lines-casing';
const LINES_LAYER = 'map-view-lines';
const DASHED_LINES_LAYER = 'map-view-lines-dashed';

/** The GeoJSON source of the points, and its layer. */
export const POINTS_SOURCE = 'map-view-points';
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

/** How far from a line, in pixels, a double-click still hits it. */
const LINE_HIT_PIXELS = 4;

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
export interface OverlayColors {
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
export function overlayColors(scheme: MapColorScheme): OverlayColors {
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
export function linesData(lines: readonly MapLine[]) {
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
export function pointsData(points: readonly MapPoint[], selectedId: string | undefined) {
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
export function pointsDataWithMoved(
  points: readonly MapPoint[],
  selectedId: string | undefined,
  movedId: string,
  lngLat: Pick<LngLat, 'lng' | 'lat'>,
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
export function addOverlayLayers(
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
export function pointAt(map: MapLibreMap, event: MapMouseEvent): string | undefined {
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
export function lineAt(map: MapLibreMap, event: MapMouseEvent): string | undefined {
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
