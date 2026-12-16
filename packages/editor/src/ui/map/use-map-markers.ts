// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { type LngLat, type MapLibreMap, Marker } from 'maplibre-gl';
import { useEffect, useEffectEvent } from 'react';

import type { MapMarker, MapVariant } from './map-types';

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
export function createMarkerElement(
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
 * Whether a mouse event's `target` is a marker, or inside one. A click on a marker reaches
 * the map too, and the map leaves it to the marker.
 */
export function isOnMarker(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(`.${MARKER_CLASS}`) !== null;
}

/** What {@link useMapMarkers} calls when the user acts on a marker. */
export interface MapMarkerHandlers {
  /**
   * Called with a marker's id and where it was dropped. Markers can be dragged only when it
   * is given. The marker goes back to its given position, until it is given a new one.
   */
  readonly onDragEnd?: (id: string, lngLat: LngLat) => void;
  /** Called with a marker's id when the user clicks it (MapLibre does not, after a drag). */
  readonly onClick?: (id: string) => void;
  /** Called with a marker's id when the user double-clicks it. */
  readonly onDoubleClick?: (id: string) => void;
}

/**
 * Draws `markers` on `map`, once it has loaded, with the one whose id is `selectedId` drawn
 * as selected. When they change, or the map is created again, it removes the old markers and
 * draws them all again: simple, and cheap for tens of them.
 */
export function useMapMarkers(
  map: MapLibreMap | null,
  markers: readonly MapMarker[] | undefined,
  selectedId: string | undefined,
  { onDragEnd, onClick, onDoubleClick }: MapMarkerHandlers,
): void {
  const draggable = onDragEnd !== undefined;
  // Effect events always see the latest handlers, but are not dependencies of the effect, so
  // new handlers on each render do not draw the markers again.
  const handleDragEnd = useEffectEvent((id: string, lngLat: LngLat) => {
    onDragEnd?.(id, lngLat);
  });
  const handleClick = useEffectEvent((id: string) => {
    onClick?.(id);
  });
  const handleDoubleClick = useEffectEvent((id: string) => {
    onDoubleClick?.(id);
  });

  useEffect(() => {
    if (map === null || markers === undefined) return;
    const placed = markers.map(({ id, position, label, emphasized, variant }) => {
      const element = createMarkerElement(label, id === selectedId, emphasized ?? false, variant);
      const marker = new Marker({ element, draggable })
        .setLngLat([position.lon, position.lat])
        .addTo(map);
      marker.on('dragend', () => {
        const dropped = marker.getLngLat();
        // Back where it is given, in case the parent keeps the point where it was, as for
        // points. A parent that moves it gives it its new position, which draws it again.
        marker.setLngLat([position.lon, position.lat]);
        handleDragEnd(id, dropped);
      });
      marker.on('click', () => {
        handleClick(id);
      });
      element.addEventListener('dblclick', () => {
        handleDoubleClick(id);
      });
      return marker;
    });
    return () => {
      for (const marker of placed) marker.remove();
    };
  }, [map, markers, draggable, selectedId]);
}
