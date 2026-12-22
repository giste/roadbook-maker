// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { type CanvasPoint, type Road, TULIP_CANVAS } from '@roadbook-maker/core';

import type { RoadEnd } from './tulip-edits';

/**
 * The points a road goes through on the canvas, measured from its top-left corner, as Konva
 * draws a line: one flat list `[x1, y1, x2, y2, …]`. They are its start (the junction when it
 * has none), its handles and its end, as in Roadbook Navigator's `canvasPoints`.
 *
 * The road's own points are relative to the junction, so each one is moved by the junction's
 * position.
 */
export function roadPoints(road: Road): number[] {
  const { junction } = TULIP_CANVAS;
  const points: CanvasPoint[] = [road.start ?? { x: 0, y: 0 }, ...road.handles, road.end];
  return points.flatMap(({ x, y }) => [junction.x + x, junction.y + y]);
}

/**
 * Where one end of a road is on the canvas, measured from its top-left corner: its start (the
 * junction when it has none) or its end.
 */
export function roadEndOnCanvas(road: Road, roadEnd: RoadEnd): CanvasPoint {
  const { junction } = TULIP_CANVAS;
  const point = roadEnd === 'start' ? (road.start ?? { x: 0, y: 0 }) : road.end;
  return { x: junction.x + point.x, y: junction.y + point.y };
}

/** Where the handles of a road are on the canvas, measured from its top-left corner, in order. */
export function handlesOnCanvas(road: Road): CanvasPoint[] {
  const { junction } = TULIP_CANVAS;
  return road.handles.map(({ x, y }) => ({ x: junction.x + x, y: junction.y + y }));
}
