// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/** Length of each side of the arrow head at the end of the way out, in canvas units. */
const ARROW_SIDE = 20;

/** Half the angle at the tip of the arrow head: 30°, in radians. */
const ARROW_HALF_ANGLE = Math.PI / 6;

/**
 * The arrow head at the end of a road, as Roadbook Navigator draws it: a triangle whose base
 * is centred on the road's end and whose tip points on, in the direction of the road's last
 * stretch. Its three corners are a flat list `[x1, y1, x2, y2, x3, y3]`, starting at the tip,
 * as Konva draws a closed line.
 *
 * Roads are straight lines between their points for now, so the direction at the end is the
 * last one's. When they become curves, it will follow the curve, as in Roadbook Navigator.
 *
 * @param points - The road's points, as `roadPoints` gives them: at least two.
 */
export function arrowHead(points: readonly number[]): number[] {
  const [fromX = 0, fromY = 0, endX = 0, endY = 0] = points.slice(-4);
  const angle = Math.atan2(endY - fromY, endX - fromX);
  const height = ARROW_SIDE * Math.cos(ARROW_HALF_ANGLE);
  const tipX = endX + height * Math.cos(angle);
  const tipY = endY + height * Math.sin(angle);
  return [
    tipX,
    tipY,
    tipX - ARROW_SIDE * Math.cos(angle - ARROW_HALF_ANGLE),
    tipY - ARROW_SIDE * Math.sin(angle - ARROW_HALF_ANGLE),
    tipX - ARROW_SIDE * Math.cos(angle + ARROW_HALF_ANGLE),
    tipY - ARROW_SIDE * Math.sin(angle + ARROW_HALF_ANGLE),
  ];
}
