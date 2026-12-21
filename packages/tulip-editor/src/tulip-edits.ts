// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { type CanvasPoint, TULIP_CANVAS, type Tulip } from '@roadbook-maker/core';

/**
 * A copy of `tulip` whose way out ends at `point`, a point of the canvas, in canvas units from
 * its top-left corner, as the pointer gives it. The road's points are relative to the junction,
 * so the point is moved there, and rounded to whole units: a tulip is a sketch, and whole
 * numbers keep the saved file short.
 */
export function withRoadOutEnd(tulip: Tulip, point: CanvasPoint): Tulip {
  const { junction } = TULIP_CANVAS;
  const end = { x: Math.round(point.x - junction.x), y: Math.round(point.y - junction.y) };
  return { ...tulip, track: { ...tulip.track, roadOut: { ...tulip.track.roadOut, end } } };
}
