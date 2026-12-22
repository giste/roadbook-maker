// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/** Length of each side of the arrow head at the end of the way out, in canvas units. */
const ARROW_SIDE = 20;

/** Half the angle at the tip of the arrow head: 30°, in radians. */
const ARROW_HALF_ANGLE = Math.PI / 6;

/** Length of the bar across the end of the other roads, in canvas units. */
const END_BAR_LENGTH = 20;

/**
 * The arrow head at the end of a road, as Roadbook Navigator draws it: a triangle whose base
 * is centred on the road's end and whose tip points on, in the direction of the road's last
 * stretch. Its three corners are a flat list `[x1, y1, x2, y2, x3, y3]`, starting at the tip,
 * as Konva draws a closed line.
 *
 * @param points - The road's points, as `roadPoints` gives them: at least two.
 */
export function arrowHead(points: readonly number[]): number[] {
  const { endX, endY, angle } = roadEnd(points);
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

/**
 * The bar across the end of a road, as Roadbook Navigator draws it at the end of the roads the
 * rider does not take: a line centred on the road's end, across the direction of its last
 * stretch. Its two ends are a flat list `[x1, y1, x2, y2]`, as Konva draws a line.
 *
 * @param points - The road's points, as `roadPoints` gives them: at least two.
 */
export function endBar(points: readonly number[]): number[] {
  const { endX, endY, angle } = roadEnd(points);
  const halfX = (-Math.sin(angle) * END_BAR_LENGTH) / 2;
  const halfY = (Math.cos(angle) * END_BAR_LENGTH) / 2;
  return [endX + halfX, endY + halfY, endX - halfX, endY - halfY];
}

/**
 * Where a road ends, and the direction of its last stretch there, as an angle in radians from
 * the x axis. Roads are straight lines between their points for now, so it is the last one's.
 * When they become curves, it will follow the curve, as in Roadbook Navigator.
 */
function roadEnd(points: readonly number[]) {
  const [fromX = 0, fromY = 0, endX = 0, endY = 0] = points.slice(-4);
  return { endX, endY, angle: Math.atan2(endY - fromY, endX - fromX) };
}
