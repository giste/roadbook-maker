// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { type CanvasPoint, type Road, type Tulip, wholeCanvasPoint } from './tulip';

/**
 * Where the way in ends: just below the junction, as Roadbook Navigator draws it when a file
 * does not say.
 */
const ROAD_IN_END: CanvasPoint = { x: 0, y: 35 };

/** The length of the way out, in canvas units, when it fits in the exit limits. */
const ROAD_OUT_LENGTH = 60;

/**
 * Margin between the tulip's edge and the end of the way out, in canvas units. The canvas
 * spans from 100 left to 100 right of the junction, and from 85 above to 50 below it.
 */
const EXIT_MARGIN = 25;

/** The rectangle the way out never goes beyond, relative to the junction. */
const EXIT_LIMITS = {
  left: -100 + EXIT_MARGIN,
  right: 100 - EXIT_MARGIN,
  top: -85 + EXIT_MARGIN,
  bottom: 50 - EXIT_MARGIN,
} as const;

/**
 * The tulip of a waypoint that the user has not drawn yet: for now, only its track, made from
 * the turn. The way in comes from the bottom, and the way out leaves in the direction of the
 * turn, as the rider sees it: straight on is up, a right turn points right and a U-turn points
 * down. Both are plain tracks. Its points are in whole canvas units, as a tulip keeps them (see
 * `wholeCanvasPoint`), so it can be saved as the user's tulips are.
 *
 * @param turn - The turn at the waypoint, in degrees: 0 straight on, 90 right, -90 left, 180
 *   a U-turn (see `waypointDetails`).
 */
export function defaultTulip(turn: number): Tulip {
  return {
    track: {
      roadIn: straightRoad(ROAD_IN_END),
      roadOut: straightRoad(wholeCanvasPoint(exitPoint(turn))),
    },
    roads: [],
  };
}

/** A plain track from the junction to `end`. */
function straightRoad(end: CanvasPoint): Road {
  return { end, type: 'track', handles: [] };
}

/**
 * Where a road leaving the junction in the direction of `turn` ends, as the way out does: a
 * ray from the junction as long as {@link ROAD_OUT_LENGTH}, or shorter if it reaches the exit
 * limits first. There is less room below the junction, so sharp turns and U-turns are shorter.
 * Also used for the roads the user adds (see `addRoad`).
 *
 * @param turn - The direction, in degrees, as the rider sees it: 0 straight on (up), 90 right.
 */
export function exitPoint(turn: number): CanvasPoint {
  // On the canvas, angle 0 points right and angles grow clockwise, because y grows downwards.
  // Straight on (turn 0) points up, which is -90°.
  const angle = ((turn - 90) * Math.PI) / 180;
  return rayToExitLimits(Math.cos(angle), Math.sin(angle));
}

/**
 * Follows the ray from the junction in the direction (`dx`, `dy`), a unit vector, and returns
 * where it ends: at {@link ROAD_OUT_LENGTH}, or where it first reaches the exit limits if that
 * is nearer. Along each axis the ray moves on, it reaches the limit on that side at distance
 * `limit / d`; the nearest of those is where it would leave the rectangle.
 */
function rayToExitLimits(dx: number, dy: number): CanvasPoint {
  let distance = ROAD_OUT_LENGTH;
  if (dx > 0) distance = Math.min(distance, EXIT_LIMITS.right / dx);
  if (dx < 0) distance = Math.min(distance, EXIT_LIMITS.left / dx);
  if (dy > 0) distance = Math.min(distance, EXIT_LIMITS.bottom / dy);
  if (dy < 0) distance = Math.min(distance, EXIT_LIMITS.top / dy);
  return { x: dx * distance, y: dy * distance };
}
