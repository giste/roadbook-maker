// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { GeoJSONSource, MapLibreMap } from 'maplibre-gl';
import { type RefObject, useEffect, useEffectEvent } from 'react';

import type { MapColorScheme } from './base-maps';
import {
  addOverlayLayers,
  LINES_SOURCE,
  linesData,
  overlayColors,
  POINTS_SOURCE,
  pointsData,
} from './map-overlays';
import type { MapLine, MapPoint } from './map-types';

/** The style of the map, as {@link useMapOverlays} needs it to know when to draw. */
export interface MapStyleState {
  /**
   * How many styles the map has loaded. A new style has none of the lines and points, so
   * they are added again each time one loads.
   */
  readonly loads: number;
  /** True while a new style loads: nothing can be added to it meanwhile. */
  readonly loading: RefObject<boolean>;
}

/**
 * Draws `lines` and `points` on `map`, once it has loaded, in the colors of `colorScheme`:
 * adds their sources and layers the first time, and to each new style, and gives the sources
 * the new data afterwards. One effect for both, so the points are always added after the
 * lines, over them.
 */
export function useMapOverlays(
  map: MapLibreMap | null,
  style: MapStyleState,
  colorScheme: MapColorScheme,
  lines: readonly MapLine[] | undefined,
  points: readonly MapPoint[] | undefined,
  selectedPointId: string | undefined,
): void {
  // The colors are read when the layers are added to a style. A new scheme brings a new
  // style, which adds them again in its colors, so they are not a reason to run the effect.
  const currentColors = useEffectEvent(() => overlayColors(colorScheme));
  const { loads, loading } = style;

  useEffect(() => {
    // While a new style loads, nothing can be added to it: its `style.load` runs this again.
    if (map === null || loading.current) return;
    const currentLines = lines ?? [];
    const currentPoints = points ?? [];
    const linesSource = map.getSource<GeoJSONSource>(LINES_SOURCE);
    const pointsSource = map.getSource<GeoJSONSource>(POINTS_SOURCE);
    if (linesSource === undefined || pointsSource === undefined) {
      addOverlayLayers(map, currentLines, currentPoints, selectedPointId, currentColors());
      return;
    }
    void linesSource.setData(linesData(currentLines));
    void pointsSource.setData(pointsData(currentPoints, selectedPointId));
  }, [map, loads, loading, lines, points, selectedPointId]);
}
