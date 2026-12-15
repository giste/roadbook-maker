// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  addControlPoint,
  confirmWaypoint,
  controlPointId,
  type ControlPointId,
  createWaypoint,
  deleteRoutePoint,
  droppedWaypoints,
  EMPTY_ROUTE,
  ensureEndWaypoints,
  type GeoPoint,
  insertRoutePoint,
  isEndControlPoint,
  moveControlPoint,
  moveRoutePoint,
  ok,
  parseRoadbookJson,
  removeControlPoint,
  removeWaypoint,
  type Result,
  type RoadbookFileError,
  type Route,
  type RoutePointRef,
  type SegmentEnds,
  setSegmentGeometry,
  setWaypoint,
  setWaypointOnLine,
  waypointAt,
  waypointId,
  type WaypointId,
} from '@roadbook-maker/core';
import { createStore, type StoreApi } from 'zustand/vanilla';

import type { IdGenerator } from '../ports/id-generator';
import type { RoutedPath } from '../routing/routing-service';

/** A calculated point: its segment, its place in that segment's line, and its position. */
export interface PlacedRoutePoint {
  readonly segment: number;
  readonly index: number;
  readonly position: GeoPoint;
}

/** What the route store holds, and the actions that change it. */
export interface RouteState {
  /** The route: its control points, in order, and the segments between them. */
  readonly route: Route;
  /** How many waypoints routing removed since the user last closed the alert about them. */
  readonly droppedCount: number;

  /** Adds a control point at the end of the route, with a new id. */
  readonly addControlPoint: (position: GeoPoint) => void;
  /** Moves a control point. If it is a waypoint, its waypoint moves with it, to review. */
  readonly moveControlPoint: (id: ControlPointId, position: GeoPoint) => void;
  /** Removes a control point, and its waypoint with it. */
  readonly removeControlPoint: (id: ControlPointId) => void;
  /**
   * Moves a calculated point of a routed segment's line. The segment stays routed. If the
   * point is a waypoint, its waypoint moves with it, to review.
   */
  readonly moveRoutePoint: (segment: number, index: number, position: GeoPoint) => void;
  /** Deletes a calculated point of a routed segment's line, and its waypoint with it. */
  readonly deleteRoutePoint: (segment: number, index: number) => void;
  /**
   * Inserts a calculated point on a routed segment's line, at the place nearest to
   * `position`, unless a point is already there.
   *
   * @returns The new point, or the one already there (a control point at an end of the
   *   line), or `undefined` if the segment needs routing.
   */
  readonly insertRoutePoint: (segment: number, position: GeoPoint) => RoutePointRef | undefined;
  /** Makes a point a waypoint, with a new id. */
  readonly setWaypoint: (at: RoutePointRef) => void;
  /**
   * Makes the place of a routed segment's line nearest to `position` a waypoint, with a new
   * id: on the point there, or on a new point if there is none.
   *
   * @returns The point that became the waypoint, or `undefined` if none did: the segment
   *   needs routing, or that place is an end of the line or already a waypoint.
   */
  readonly addWaypointOnLine: (segment: number, position: GeoPoint) => PlacedRoutePoint | undefined;
  /** Turns a waypoint back into a plain point. */
  readonly removeWaypoint: (id: WaypointId) => void;
  /**
   * Makes a point a waypoint, or a plain point again if it is one. The first and last
   * control points are always waypoints, so theirs stays.
   */
  readonly toggleWaypoint: (at: RoutePointRef) => void;
  /** Marks a waypoint as reviewed, once the user checked it after its point moved. */
  readonly markWaypointReviewed: (id: WaypointId) => void;
  /** Accepts a proposed waypoint: it becomes one the user wants. */
  readonly acceptWaypoint: (id: WaypointId) => void;
  /**
   * Gives a segment the line the router found, with proposed waypoints where the router
   * suggests them, and counts the waypoints the new line drops. A line for a segment that
   * changed meanwhile is ignored.
   */
  readonly applyRouting: (ends: SegmentEnds, path: RoutedPath) => void;
  /** Sets the count of dropped waypoints back to zero, when the user closes the alert. */
  readonly clearDroppedCount: () => void;
  /**
   * Opens a roadbook file: its route replaces the one being edited, and the count of dropped
   * waypoints starts again from zero. If the file's ends have no waypoints, they get
   * automatic ones, as always.
   *
   * @param text - The file's contents.
   * @returns The route now being edited, or why the file could not be read, in which case
   *   nothing changes.
   */
  readonly openRoadbook: (text: string) => Result<Route, RoadbookFileError>;
}

/** What the route store needs from outside. */
export interface RouteStoreDependencies {
  /** Makes the ids of new control points and waypoints. */
  readonly newId: IdGenerator;
}

/**
 * Creates the route store: the route the user is editing, and the actions that change it
 * (AGENTS.md §4). Every change goes through these actions, which call the domain functions
 * of `@roadbook-maker/core` and keep the rule that the first and last control points are
 * always waypoints.
 *
 * It is a plain Zustand store, with no React: the app gives it to its components with a
 * hook, and the tests use it directly.
 */
export function createRouteStore({ newId }: RouteStoreDependencies): StoreApi<RouteState> {
  /** `route` with automatic waypoints on its ends. Called after every change to its points. */
  function withEndWaypoints(route: Route): Route {
    return ensureEndWaypoints(route, () => waypointId(newId()));
  }

  return createStore<RouteState>()((set, get) => {
    /** Replaces the route with `change(route)`. */
    function updateRoute(change: (route: Route) => Route) {
      set((state) => ({ route: change(state.route) }));
    }

    return {
      route: EMPTY_ROUTE,
      droppedCount: 0,

      addControlPoint: (position) => {
        const point = { id: controlPointId(newId()), position };
        updateRoute((route) => withEndWaypoints(addControlPoint(route, point)));
      },

      moveControlPoint: (id, position) => {
        updateRoute((route) => moveControlPoint(route, id, position));
      },

      removeControlPoint: (id) => {
        updateRoute((route) => withEndWaypoints(removeControlPoint(route, id)));
      },

      moveRoutePoint: (segment, index, position) => {
        updateRoute((route) => moveRoutePoint(route, segment, index, position));
      },

      deleteRoutePoint: (segment, index) => {
        updateRoute((route) => deleteRoutePoint(route, segment, index));
      },

      insertRoutePoint: (segment, position) => {
        const inserted = insertRoutePoint(get().route, segment, position);
        if (inserted === undefined) return undefined;
        set({ route: inserted.route });
        return inserted.at;
      },

      setWaypoint: (at) => {
        const waypoint = createWaypoint(waypointId(newId()));
        updateRoute((route) => setWaypoint(route, at, waypoint));
      },

      addWaypointOnLine: (segment, position) => {
        const waypoint = createWaypoint(waypointId(newId()));
        updateRoute((route) => setWaypointOnLine(route, segment, position, waypoint));
        const line = get().route.segments[segment]?.geometry ?? [];
        const index = line.findIndex((point) => point.waypoint?.id === waypoint.id);
        const point = line[index];
        return point === undefined ? undefined : { segment, index, position: point.position };
      },

      removeWaypoint: (id) => {
        // The ends keep theirs: if one lost it, it gets an automatic one again.
        updateRoute((route) => withEndWaypoints(removeWaypoint(route, id)));
      },

      toggleWaypoint: (at) => {
        const { route, setWaypoint, removeWaypoint } = get();
        if (at.kind === 'controlPoint' && isEndControlPoint(route, at.id)) return;
        const waypoint = waypointAt(route, at);
        if (waypoint === undefined) setWaypoint(at);
        else removeWaypoint(waypoint.id);
      },

      markWaypointReviewed: (id) => {
        updateRoute((route) => confirmWaypoint(route, id));
      },

      acceptWaypoint: (id) => {
        updateRoute((route) => confirmWaypoint(route, id));
      },

      applyRouting: (ends, { coordinates, suggestedWaypoints }) => {
        set((state) => {
          const route = setSegmentGeometry(state.route, ends, coordinates, {
            indexes: suggestedWaypoints,
            newId: () => waypointId(newId()),
          });
          const dropped = droppedWaypoints(state.route, route).length;
          return { route, droppedCount: state.droppedCount + dropped };
        });
      },

      clearDroppedCount: () => {
        set({ droppedCount: 0 });
      },

      openRoadbook: (text) => {
        const result = parseRoadbookJson(text);
        if (!result.ok) return result;
        set({ route: withEndWaypoints(result.value), droppedCount: 0 });
        return ok(get().route);
      },
    };
  });
}
