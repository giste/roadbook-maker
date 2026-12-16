// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { GeoJSONSource, LngLat, MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import { useEffect, useEffectEvent } from 'react';

import { lineAt, pointAt, POINTS_SOURCE, pointsData, pointsDataWithMoved } from './map-overlays';
import type { MapPoint } from './map-types';
import { isOnMarker } from './use-map-markers';

/**
 * How long a click on the map waits, in milliseconds, before it is reported with
 * `onMapClick`. A double-click starts with two clicks: if it comes within this time, they
 * are dropped, so a double-click only zooms.
 */
export const MAP_CLICK_DELAY_MS = 300;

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

/** What {@link useMapInteractions} calls when the user acts on the map, its points or lines. */
export interface MapInteractionHandlers {
  /** Called with the clicked position, after {@link MAP_CLICK_DELAY_MS}, unless it is part of a double-click. */
  readonly onMapClick?: (lngLat: LngLat) => void;
  /** Called with a point's id when the user clicks it, instead of `onMapClick`. */
  readonly onPointClick?: (id: string) => void;
  /** Called with a point's id when the user double-clicks it. The map does not zoom. */
  readonly onPointDoubleClick?: (id: string) => void;
  /**
   * Called with a line's id and the position when the user double-clicks it, away from its
   * points and markers. The map does not zoom.
   */
  readonly onLineDoubleClick?: (id: string, lngLat: LngLat) => void;
  /** Called with a point's id and where it was dropped. Points can be dragged only when it is given. */
  readonly onPointDragEnd?: (id: string, lngLat: LngLat) => void;
}

/**
 * Listens to the mouse on `map`, once it has loaded: clicks and double-clicks on the map, its
 * points and its lines, dragging points, and the cursor over what reacts to the mouse.
 * `points` and `selectedPointId` are what the map draws, to move a point while it is dragged
 * and put it back once it is dropped. Markers handle their own events (`useMapMarkers`).
 */
export function useMapInteractions(
  map: MapLibreMap | null,
  points: readonly MapPoint[] | undefined,
  selectedPointId: string | undefined,
  handlers: MapInteractionHandlers,
): void {
  // Effect events always see the latest props, but are not dependencies of the effect, so
  // new handlers on each render do not add the listeners again.
  const handleClick = useEffectEvent((lngLat: LngLat) => {
    handlers.onMapClick?.(lngLat);
  });
  const handlePointClick = useEffectEvent((id: string) => {
    handlers.onPointClick?.(id);
  });
  const handlePointDoubleClick = useEffectEvent((id: string) => {
    handlers.onPointDoubleClick?.(id);
  });
  const handleLineDoubleClick = useEffectEvent((id: string, lngLat: LngLat) => {
    handlers.onLineDoubleClick?.(id, lngLat);
  });
  const handlePointDragEnd = useEffectEvent((id: string, lngLat: LngLat) => {
    handlers.onPointDragEnd?.(id, lngLat);
  });
  // Whether a point under the mouse can be dragged now.
  const canDragPoints = useEffectEvent(() => handlers.onPointDragEnd !== undefined);
  // The points as they are given, with `movedId` at `lngLat` while it is dragged, or as given
  // if absent, once it is dropped.
  const currentPointsData = useEffectEvent((moved?: { id: string; lngLat: LngLat }) =>
    moved === undefined
      ? pointsData(points ?? [], selectedPointId)
      : pointsDataWithMoved(points ?? [], selectedPointId, moved.id, moved.lngLat),
  );
  // The cursor for the mouse at `event`: over a point or a line only when they react to it.
  // An empty string leaves the map's own cursor, from map-view.css.
  const cursorAt = useEffectEvent((loaded: MapLibreMap, event: MapMouseEvent) => {
    const overPoint = handlers.onPointClick !== undefined || handlers.onPointDragEnd !== undefined;
    if (overPoint && pointAt(loaded, event) !== undefined) return CURSOR_OVER_POINT;
    if (handlers.onLineDoubleClick !== undefined && lineAt(loaded, event) !== undefined) {
      return CURSOR_OVER_LINE;
    }
    return '';
  });

  useEffect(() => {
    if (map === null) return;
    // The clicks on the map waiting for MAP_CLICK_DELAY_MS, in case a double-click follows.
    const pendingClicks = new Set<ReturnType<typeof setTimeout>>();
    const dropPendingClicks = () => {
      for (const timer of pendingClicks) clearTimeout(timer);
      pendingClicks.clear();
    };
    const showPointsAsGiven = () => {
      void map.getSource<GeoJSONSource>(POINTS_SOURCE)?.setData(currentPointsData());
    };

    const onClick = (event: MapMouseEvent) => {
      // A click on a marker reaches the map too, also when a dragged marker is dropped.
      if (isOnMarker(event.originalEvent.target)) return;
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
    };
    // The point the user pressed the mouse button on, while it is down: where it was pressed,
    // and whether it has moved past POINT_DRAG_PIXELS, which makes it a drag.
    let pointDrag: { id: string; x: number; y: number; dragging: boolean } | null = null;
    const onMouseDown = (event: MapMouseEvent) => {
      if (!canDragPoints()) return;
      const id = pointAt(map, event);
      if (id === undefined) return;
      // Stops MapLibre from panning the map while the point is dragged.
      event.preventDefault();
      pointDrag = { id, x: event.point.x, y: event.point.y, dragging: false };
    };
    // A cheap query around the mouse, as for clicks, on every move over the map.
    const onMouseMove = (event: MapMouseEvent) => {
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
    };
    const onMouseUp = (event: MapMouseEvent) => {
      const drag = pointDrag;
      pointDrag = null;
      if (drag?.dragging !== true) return;
      map.getCanvas().style.cursor = cursorAt(map, event);
      // Back to the points as given, in case the parent keeps the point where it was.
      showPointsAsGiven();
      handlePointDragEnd(drag.id, event.lngLat);
    };
    // A point dropped off the map, where the map gets no mouseup, goes back where it was.
    const onMouseOut = () => {
      if (pointDrag?.dragging === true) showPointsAsGiven();
      pointDrag = null;
    };
    const onDoubleClick = (event: MapMouseEvent) => {
      // The two clicks of a double-click are not map clicks.
      dropPendingClicks();
      // On a marker, a point or a line, a double-click is for them: preventDefault() stops
      // MapLibre from zooming in. The marker's own listener reports it. Points are drawn
      // over the lines, so they come first.
      if (isOnMarker(event.originalEvent.target)) {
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
    };

    map.on('click', onClick);
    map.on('mousedown', onMouseDown);
    map.on('mousemove', onMouseMove);
    map.on('mouseup', onMouseUp);
    map.on('mouseout', onMouseOut);
    map.on('dblclick', onDoubleClick);
    return () => {
      dropPendingClicks();
      map.off('click', onClick);
      map.off('mousedown', onMouseDown);
      map.off('mousemove', onMouseMove);
      map.off('mouseup', onMouseUp);
      map.off('mouseout', onMouseOut);
      map.off('dblclick', onDoubleClick);
    };
  }, [map]);
}
