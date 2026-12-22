// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { CanvasPoint, Tulip } from '@roadbook-maker/core';
import { useState } from 'react';

import { type RoadPointRef, withRoadPointMoved } from './tulip-edits';

/** The point of a road the user is dragging, and where it is now, in canvas units. */
interface Dragging {
  readonly target: RoadPointRef;
  readonly point: CanvasPoint;
}

/** What {@link useDragPreview} returns. */
export interface DragPreview {
  /** The tulip to draw: `tulip` itself, or while the user drags a point, with it moved. */
  readonly shown: Tulip;
  /** Call while the user drags the point `target`, with where it is now, in canvas units. */
  readonly move: (target: RoadPointRef, point: CanvasPoint) => void;
  /** Call when the user drops the point `target`, with where, in canvas units. */
  readonly drop: (target: RoadPointRef, point: CanvasPoint) => void;
}

/**
 * Previews a drag of a point of a road, an end or a handle. While the user drags, the tulip to draw follows the
 * pointer, but nothing is saved: `onChange` is called only once, with the edited tulip, when
 * they drop it.
 *
 * A custom hook: it keeps the drag's state and logic out of the component that draws.
 */
export function useDragPreview(
  tulip: Tulip,
  onChange: ((tulip: Tulip) => void) | undefined,
): DragPreview {
  // The point the user is dragging, and where; null when they are not dragging.
  const [dragging, setDragging] = useState<Dragging | null>(null);
  const shown =
    dragging === null ? tulip : withRoadPointMoved(tulip, dragging.target, dragging.point);

  const move = (target: RoadPointRef, point: CanvasPoint) => {
    setDragging({ target, point });
  };
  const drop = (target: RoadPointRef, point: CanvasPoint) => {
    setDragging(null);
    onChange?.(withRoadPointMoved(tulip, target, point));
  };

  return { shown, move, drop };
}
