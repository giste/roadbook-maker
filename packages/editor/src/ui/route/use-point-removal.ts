// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  pointRemovalLosses,
  type PointRemovalLosses,
  type RoutePointRef,
} from '@roadbook-maker/core';

import { useRouteStore } from '../../state/route-store-context';
import { useConfirmation } from '../use-confirmation';
import type { ConfirmRemovePointModalProps } from './confirm-remove-point-modal';

/** Nothing lost: what the dialog names before the first question. */
const NO_LOSSES: PointRemovalLosses = { waypoint: false, edits: false };

/** What {@link usePointRemoval} returns. */
export interface PointRemoval {
  /**
   * Removes the point at `at` now if that loses nothing the user made, or asks first: its
   * waypoint, or hand edits to a line next to it (see core's `pointRemovalLosses`).
   */
  readonly removeOrAsk: (at: RoutePointRef) => void;
  /** The props of the {@link ConfirmRemovePointModal} that asks. */
  readonly dialog: ConfirmRemovePointModalProps;
}

/**
 * Removes points of the route in the store, after asking when the user would lose work.
 *
 * @param onRemoved - Called after a point is removed, for example to clear the selection.
 */
export function usePointRemoval(onRemoved: () => void): PointRemoval {
  const route = useRouteStore((state) => state.route);
  const removeControlPoint = useRouteStore((state) => state.removeControlPoint);
  const deleteRoutePoint = useRouteStore((state) => state.deleteRoutePoint);

  function removeNow(at: RoutePointRef) {
    if (at.offset === 0) removeControlPoint(at.control);
    else deleteRoutePoint(at);
    onRemoved();
  }

  // The removal waiting for the user's answer, with what it would lose, for the dialog.
  const removal = useConfirmation<{ at: RoutePointRef; losses: PointRemovalLosses }>(({ at }) => {
    removeNow(at);
  });

  return {
    removeOrAsk: (at) => {
      const losses = pointRemovalLosses(route, at);
      if (losses.waypoint || losses.edits) removal.ask({ at, losses });
      else removeNow(at);
    },
    dialog: {
      opened: removal.opened,
      losses: removal.asked?.losses ?? NO_LOSSES,
      onConfirm: removal.confirm,
      onCancel: removal.cancel,
    },
  };
}
