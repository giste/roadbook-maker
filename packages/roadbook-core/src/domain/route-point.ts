// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { GeoPoint } from './geo-point';
import type { Waypoint } from './waypoint';

/**
 * A point of a segment's line, as the router placed it on the roads (a calculated point).
 * It has no id of its own: the line is replaced when its segment is routed again. Any of
 * them may be marked as a waypoint.
 */
export interface RoutePoint {
  readonly position: GeoPoint;
  /** The waypoint on this point, if it is one. */
  readonly waypoint?: Waypoint;
}
