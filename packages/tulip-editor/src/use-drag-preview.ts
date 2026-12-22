// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { CanvasPoint, Tulip } from '@roadbook-maker/core';
import { useState } from 'react';

import { type RoadEndRef, withRoadEndMoved } from './tulip-edits';

/** The end of a road the user is dragging, and where it is now, in canvas units. */
interface Dragging {
  readonly target: RoadEndRef;
  readonly point: CanvasPoint;
}

/** What {@link useDragPreview} returns. */
export interface DragPreview {
  /** The tulip to draw: `tulip` itself, or while the user drags an end, with that end moved. */
  readonly shown: Tulip;
  /** Call while the user drags the end `target`, with where it is now, in canvas units. */
  readonly move: (target: RoadEndRef, point: CanvasPoint) => void;
  /** Call when the user drops the end `target`, with where, in canvas units. */
  readonly drop: (target: RoadEndRef, point: CanvasPoint) => void;
}

/**
 * Previews a drag of the end of a road. While the user drags, the tulip to draw follows the
 * pointer, but nothing is saved: `onChange` is called only once, with the edited tulip, when
 * they drop it.
 *
 * A custom hook: it keeps the drag's state and logic out of the component that draws.
 */
export function useDragPreview(
  tulip: Tulip,
  onChange: ((tulip: Tulip) => void) | undefined,
): DragPreview {
  // The end the user is dragging, and where; null when they are not dragging.
  const [dragging, setDragging] = useState<Dragging | null>(null);
  const shown =
    dragging === null ? tulip : withRoadEndMoved(tulip, dragging.target, dragging.point);

  const move = (target: RoadEndRef, point: CanvasPoint) => {
    setDragging({ target, point });
  };
  const drop = (target: RoadEndRef, point: CanvasPoint) => {
    setDragging(null);
    onChange?.(withRoadEndMoved(tulip, target, point));
  };

  return { shown, move, drop };
}
