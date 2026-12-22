// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { type ControlPoint, controlPointId } from '../domain/control-point';
import { type GeoPoint, geoPoint } from '../domain/geo-point';
import type { Route, Segment } from '../domain/route';
import type { RoutePoint } from '../domain/route-point';
import type { CanvasPoint, Road, Tulip } from '../domain/tulip';
import { createWaypoint, type Waypoint, waypointId } from '../domain/waypoint';
import { err, ok, type Result } from '../result';
import type {
  CanvasPointV1,
  ControlPointV1,
  PendingSegmentV1,
  PositionV1,
  RoadbookFileV1,
  RoadV1,
  RoutedSegmentV1,
  TulipV1,
  WaypointV1,
} from './roadbook-file-v1';
import { isRoadbookFileV1 } from './validate-roadbook-file';

/** The newest format version that this code reads, and the one it writes. */
const CURRENT_VERSION = 1;

/**
 * Why a roadbook file could not be opened.
 *
 * - `invalidJson`: the text is not JSON.
 * - `unsupportedVersion`: the file is of a newer format `version`, written by a newer editor.
 * - `invalidFormat`: the JSON is not a roadbook file that the schema accepts.
 * - `inconsistentRoute`: the schema accepts it, but its parts do not fit together, for example
 *   a segment too many or two points with the same id.
 */
export type RoadbookFileError =
  | { readonly kind: 'invalidJson' }
  | { readonly kind: 'unsupportedVersion'; readonly version: number }
  | { readonly kind: 'invalidFormat' }
  | { readonly kind: 'inconsistentRoute' };

/**
 * Turns the text of a roadbook file into a route. The text is untrusted: it is checked against
 * the format's JSON Schema, and then for what the schema cannot say.
 *
 * The file's waypoint list, with its distances, is ignored: the distances are always computed
 * again from the route. So are elevations, which the editor does not use yet.
 *
 * @param text - The file's contents.
 * @returns The route, or why the file could not be read.
 */
export function parseRoadbookJson(text: string): Result<Route, RoadbookFileError> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    // JSON.parse throws only a SyntaxError, for text that is not JSON.
    return err({ kind: 'invalidJson' });
  }
  const version = newerVersion(data);
  if (version !== undefined) return err({ kind: 'unsupportedVersion', version });
  if (!isRoadbookFileV1(data)) return err({ kind: 'invalidFormat' });
  if (!isConsistent(data.route)) return err({ kind: 'inconsistentRoute' });
  return ok(toRoute(data.route));
}

/** The data's `version`, if it is a whole number newer than the current version. */
function newerVersion(data: unknown): number | undefined {
  if (typeof data !== 'object' || data === null || !('version' in data)) return undefined;
  const { version } = data;
  return typeof version === 'number' && Number.isInteger(version) && version > CURRENT_VERSION
    ? version
    : undefined;
}

/** Checks the rules of a route that the schema cannot express. */
function isConsistent({ controlPoints, segments }: RoadbookFileV1['route']): boolean {
  // One segment between each two consecutive control points.
  if (segments.length !== Math.max(0, controlPoints.length - 1)) return false;
  if (!allDifferent(controlPoints.map(({ id }) => id))) return false;

  const waypointIds = [
    ...controlPoints.flatMap(({ waypoint }) => (waypoint === undefined ? [] : [waypoint.id])),
    ...segments.flatMap((segment) =>
      segment.geometry === null
        ? segment.keptWaypoints.map(({ waypoint }) => waypoint.id)
        : segment.waypoints.map(({ waypoint }) => waypoint.id),
    ),
  ];
  if (!allDifferent(waypointIds)) return false;

  return segments.every((segment) => {
    if (segment.geometry === null) return true;
    const indexes = segment.waypoints.map(({ index }) => index);
    // On an inner point (the schema already checks that the index is at least 1), one each.
    const last = segment.geometry.length - 1;
    return indexes.every((index) => index < last) && allDifferent(indexes);
  });
}

function allDifferent(values: readonly unknown[]): boolean {
  return new Set(values).size === values.length;
}

function toRoute({ controlPoints, segments }: RoadbookFileV1['route']): Route {
  return {
    controlPoints: controlPoints.map(toControlPoint),
    segments: segments.map(toSegment),
  };
}

function toControlPoint({ id, position, waypoint }: ControlPointV1): ControlPoint {
  const point = { id: controlPointId(id), position: toGeoPoint(position) };
  return waypoint === undefined ? point : { ...point, waypoint: toWaypoint(waypoint) };
}

function toSegment(segment: RoutedSegmentV1 | PendingSegmentV1): Segment {
  if (segment.geometry === null) {
    return {
      line: null,
      keptWaypoints: segment.keptWaypoints.map(({ position, waypoint }) => ({
        position: toGeoPoint(position),
        waypoint: toWaypoint(waypoint),
      })),
    };
  }
  const waypoints = new Map(segment.waypoints.map(({ index, waypoint }) => [index, waypoint]));
  const positions = segment.geometry.map(toGeoPoint);
  const start = positions[0];
  const end = positions.at(-1);
  // The schema asks for two positions at least, so this is a bug, not a bad file.
  if (start === undefined || end === undefined) {
    throw new Error('The schema let a line with no ends through');
  }
  return {
    line: {
      start,
      // Inner point i is point i + 1 of the file's line, as the waypoint indexes count.
      inner: positions.slice(1, -1).map((position, i): RoutePoint => {
        const waypoint = waypoints.get(i + 1);
        return waypoint === undefined ? { position } : { position, waypoint: toWaypoint(waypoint) };
      }),
      end,
    },
  };
}

/** The position as a point; an elevation is dropped. */
function toGeoPoint([lon, lat]: PositionV1): GeoPoint {
  const point = geoPoint({ lon, lat });
  // The schema has checked the ranges, so this is a bug, not a bad file.
  if (!point.ok) throw new Error(`The schema let an invalid position through: ${point.error.kind}`);
  return point.value;
}

function toWaypoint({ id, status, automatic, tulip }: WaypointV1): Waypoint {
  const waypoint = createWaypoint(waypointId(id), { status, automatic });
  return tulip === undefined ? waypoint : { ...waypoint, tulip: toTulip(tulip) };
}

function toTulip({ track, roads }: TulipV1): Tulip {
  return {
    track: { roadIn: toRoad(track.roadIn), roadOut: toRoad(track.roadOut) },
    roads: roads.map(toRoad),
  };
}

function toRoad({ start, end, type, handles }: RoadV1): Road {
  const road = { end: toCanvasPoint(end), type, handles: handles.map(toCanvasPoint) };
  return start === undefined ? road : { start: toCanvasPoint(start), ...road };
}

function toCanvasPoint([x, y]: CanvasPointV1): CanvasPoint {
  return { x, y };
}
