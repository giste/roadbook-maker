// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { exitPoint } from './default-tulip';
import type { CanvasPoint, Road, RoadType, Tulip } from './tulip';

/**
 * The directions a new road may take, in the order they are tried, in degrees as the rider sees
 * them: straight on, right and left, the two intermediate ones ahead, then the two behind.
 */
const NEW_ROAD_DIRECTIONS = [0, 90, -90, 45, -45, 135, -135] as const;

/**
 * How close, in degrees, the end of a road may point to a direction before that direction is
 * taken: half the step between the directions, so two roads never end alike.
 */
const TAKEN_WITHIN = 22.5;

/**
 * A copy of `tulip` with one more road of type `type`, straight from the junction, the last of
 * its other roads. It goes in the first free direction of: straight on, right, left, ahead
 * right, ahead left, behind right, behind left. A direction is free when no road of the tulip,
 * its way in and way out included, ends pointing within 22.5° of it. When none is free, it goes
 * in the one farthest from every road. It is as long as a default way out (see `exitPoint`), in
 * whole canvas units.
 */
export function addRoad(tulip: Tulip, type: RoadType): Tulip {
  const end = exitPoint(newRoadDirection(tulip));
  const road: Road = { end: { x: wholeUnits(end.x), y: wholeUnits(end.y) }, type, handles: [] };
  return { ...tulip, roads: [...tulip.roads, road] };
}

/** The direction a new road takes in `tulip`, in degrees (see {@link addRoad}). */
function newRoadDirection(tulip: Tulip): number {
  const taken = [tulip.track.roadIn, tulip.track.roadOut, ...tulip.roads]
    .map((road) => directionOf(road.end))
    .filter((direction) => direction !== undefined);
  // How far each direction is from the nearest road: 180 when there is none.
  const gap = (direction: number) =>
    Math.min(180, ...taken.map((other) => angleBetween(direction, other)));

  const free = NEW_ROAD_DIRECTIONS.find((direction) => gap(direction) >= TAKEN_WITHIN);
  if (free !== undefined) return free;
  // None is free: the first of those farthest from every road.
  return NEW_ROAD_DIRECTIONS.reduce((best, direction) =>
    gap(direction) > gap(best) ? direction : best,
  );
}

/**
 * The direction a point relative to the junction lies in, in degrees as the rider sees it (0
 * up, 90 right, -90 left, 180 down), or undefined for the junction itself.
 */
function directionOf({ x, y }: CanvasPoint): number | undefined {
  if (x === 0 && y === 0) return undefined;
  // On the canvas y grows downwards, so up is -y.
  return (Math.atan2(x, -y) * 180) / Math.PI;
}

/** The angle between two directions, in degrees, from 0 to 180. */
function angleBetween(a: number, b: number): number {
  const difference = Math.abs(a - b) % 360;
  return difference > 180 ? 360 - difference : difference;
}

/** `value` rounded to a whole number, never `-0`. */
function wholeUnits(value: number): number {
  return Math.round(value) || 0;
}
