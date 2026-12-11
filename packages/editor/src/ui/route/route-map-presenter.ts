// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * The route's presenter for the map: pure functions that turn the route into what the map
 * draws (AGENTS.md §4). They know nothing about React or MapLibre, so they are tested on
 * their own.
 */

import {
  type ControlPoint,
  type Route,
  routeBounds,
  type Segment,
  type Waypoint,
  type WaypointStatus,
} from '@roadbook-maker/core';
import type { LngLatBoundsLike } from 'maplibre-gl';

import type { MapLine, MapMarker, MapPoint, MapVariant } from '../map/map-view';
import { routePointMapId } from '../selection';

/** A segment's line on the map, with the segment's index, to find it when it is clicked. */
export interface SegmentMapLine extends MapLine {
  readonly segment: number;
}

/** A calculated point drawn on the map, with where it is in the route. */
export interface CalculatedMapPoint extends MapPoint {
  readonly segment: number;
  readonly index: number;
}

/**
 * How a waypoint of each status is drawn: a proposed one is tentative, not decided yet; one
 * that needs review asks for attention; a confirmed one is plainly emphasized.
 */
const WAYPOINT_VARIANTS: Record<WaypointStatus, MapVariant | undefined> = {
  proposed: 'tentative',
  confirmed: undefined,
  needsReview: 'attention',
};

/** How a point with `waypoint` is drawn: emphasized if it is a waypoint, in its variant. */
function waypointLook(waypoint: Waypoint | undefined) {
  return {
    emphasized: waypoint !== undefined,
    variant: waypoint === undefined ? undefined : WAYPOINT_VARIANTS[waypoint.status],
  };
}

/**
 * Each control point as a marker, labelled with its number from 1. Control points that are
 * waypoints stand out, as on the route, drawn by their status.
 */
export function controlPointMarkers(controlPoints: readonly ControlPoint[]): MapMarker[] {
  return controlPoints.map((point, index) => ({
    ...point,
    label: String(index + 1),
    ...waypointLook(point.waypoint),
  }));
}

/**
 * Each segment as a line: its route along the roads once routed, or a dashed straight line
 * between its two control points while it needs routing. The id of a line is the ids of its
 * two control points; each line also keeps its segment's index.
 */
export function segmentLines(
  controlPoints: readonly ControlPoint[],
  segments: readonly Segment[],
): SegmentMapLine[] {
  return segments.flatMap((segment, index) => {
    const from = controlPoints[index];
    const to = controlPoints[index + 1];
    // Both exist by the route's rule; the check narrows them for the compiler.
    if (from === undefined || to === undefined) return [];
    const id = `${from.id}>${to.id}`;
    return segment.geometry === null
      ? [{ id, segment: index, coordinates: [from.position, to.position], dashed: true }]
      : [{ id, segment: index, coordinates: segment.geometry.map((point) => point.position) }];
  });
}

/**
 * The calculated points of the routed segments, so that any can become a waypoint. Not the
 * first and last of each line: they meet the control points, drawn as markers. Waypoints
 * stand out, drawn by their status. Calculated points have no ids: the map id is their segment and index, which each
 * point also keeps, to find it again when it is clicked.
 */
export function calculatedMapPoints(segments: readonly Segment[]): CalculatedMapPoint[] {
  return segments.flatMap((segment, segmentIndex) =>
    (segment.geometry ?? []).flatMap(({ position, waypoint }, index, line) =>
      index === 0 || index === line.length - 1
        ? []
        : [
            {
              id: routePointMapId(segmentIndex, index),
              segment: segmentIndex,
              index,
              position,
              ...waypointLook(waypoint),
            },
          ],
    ),
  );
}

/**
 * The area of the map that shows the whole route, for `MapView`'s `focusBounds`.
 *
 * @param route - The route.
 * @returns A new `[[west, south], [east, north]]` on each call, or `undefined` for a route
 *   with no points.
 */
export function routeMapBounds(route: Route): LngLatBoundsLike | undefined {
  const bounds = routeBounds(route);
  if (bounds === undefined) return undefined;
  const { west, south, east, north } = bounds;
  return [
    [west, south],
    [east, north],
  ];
}
