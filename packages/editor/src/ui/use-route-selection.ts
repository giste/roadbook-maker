// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { GeoPoint, Route, RoutePointRef } from '@roadbook-maker/core';
import { useState } from 'react';

import {
  isSelected,
  routePointMapId,
  type SelectedPoint,
  type Selection,
  selectedPoint,
} from './selection';

/** What {@link useRouteSelection} returns: the selection, what it means now, and its changes. */
export interface RouteSelection {
  /** What the user selected, even if it is no longer in the route. */
  readonly selection: Selection;
  /** The selected point, while it is still in the route (see `isSelected`). */
  readonly selectedAt: RoutePointRef | undefined;
  /** The id of the marker drawn as selected: the selected control point's id. */
  readonly selectedMarkerId: string | undefined;
  /** The map id of the calculated point drawn as selected. */
  readonly selectedPointId: string | undefined;
  /**
   * Selects `point`. Selecting the point already selected changes nothing, so what depends on
   * the selection, such as the road selected in its tulip, is kept.
   */
  readonly select: (point: SelectedPoint) => void;
  /** Selects nothing. */
  readonly clearSelection: () => void;
  /** Selects `point`, or selects nothing if it is already selected. */
  readonly toggleSelection: (point: SelectedPoint) => void;
  /**
   * Keeps the point `at` selected after it moved from `from` to `to`, if it was selected.
   * Nothing changes otherwise.
   */
  readonly followMovedPoint: (at: RoutePointRef, from: GeoPoint, to: GeoPoint) => void;
}

/** Keeps what the user selected on `route`, and gives what the map and panels need of it. */
export function useRouteSelection(route: Route): RouteSelection {
  const [selection, setSelection] = useState<Selection>(null);
  const selectedAt = selectedPoint(route, selection) === undefined ? undefined : selection?.at;
  return {
    selection,
    selectedAt,
    selectedMarkerId: selectedAt?.offset === 0 ? selectedAt.control : undefined,
    selectedPointId:
      selectedAt !== undefined && selectedAt.offset > 0 ? routePointMapId(selectedAt) : undefined,
    select: (point) => {
      setSelection((current) => (isSelected(current, point.at, point.position) ? current : point));
    },
    clearSelection: () => {
      setSelection(null);
    },
    toggleSelection: (point) => {
      setSelection((current) => (isSelected(current, point.at, point.position) ? null : point));
    },
    followMovedPoint: (at, from, to) => {
      setSelection((current) => (isSelected(current, at, from) ? { at, position: to } : current));
    },
  };
}
