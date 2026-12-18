// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * Whether a waypoint comes soon after the previous one: no farther than `shortDistance`, so the
 * roadbook highlights it, as Roadbook Navigator does. Unlike Navigator, a waypoint exactly at
 * `shortDistance` counts: distances are shown in tens of metres, so with 250 m one shown as
 * "0.25" is highlighted, as the setting reads. The first waypoint, which is 0 m from no previous
 * one, never does, and neither does one whose distance is not known yet.
 *
 * @param fromPrevious - The distance from the previous waypoint, in metres, or `undefined`
 *   while it is being calculated (see `WaypointDetails.fromPrevious`).
 * @param shortDistance - The distance below which a waypoint comes soon, in metres.
 * @returns `true` when `fromPrevious` is above 0 and up to `shortDistance`, included.
 */
export function comesSoonAfterPrevious(
  fromPrevious: number | undefined,
  shortDistance: number,
): boolean {
  return fromPrevious !== undefined && fromPrevious > 0 && fromPrevious <= shortDistance;
}
