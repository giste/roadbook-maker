// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { type CanvasPoint, type RoadRef, type Tulip, wholeCanvasPoint, withRoad } from './tulip';

/**
 * A copy of `tulip` where the road `ref` has one more handle, in the middle of its longest
 * stretch, so the user can then drag it where the road should bend. The stretches go from the
 * road's start (the junction when it has none) through its handles to its end; when two are
 * equally long, the first is used. The handle is in whole canvas units. With no road at the
 * index `ref` gives, the copy has the same roads.
 */
export function addHandle(tulip: Tulip, ref: RoadRef): Tulip {
  return withRoad(tulip, ref, (road) => {
    const points = [road.start ?? { x: 0, y: 0 }, ...road.handles, road.end];
    const stretch = longestStretch(points);
    const from = points[stretch] ?? { x: 0, y: 0 };
    const to = points[stretch + 1] ?? from;
    const middle = wholeCanvasPoint({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });
    // The stretch at `stretch` ends at the handle at `stretch`: the new one goes before it.
    const handles = road.handles.toSpliced(stretch, 0, middle);
    return { ...road, handles };
  });
}

/**
 * A copy of `tulip` where the road `ref` no longer has its handle at `index`: the road goes
 * straight from the point before it to the point after it, or bends through the other handles.
 * With no road at the index `ref` gives, or no handle at `index`, the copy has the same roads.
 */
export function removeHandle(tulip: Tulip, ref: RoadRef, index: number): Tulip {
  return withRoad(tulip, ref, (road) => ({
    ...road,
    handles: road.handles.filter((_, i) => i !== index),
  }));
}

/** The index of the longest stretch between consecutive `points`: the first, on a tie. */
function longestStretch(points: readonly CanvasPoint[]): number {
  let longest = 0;
  let longestLength = -1;
  for (let i = 0; i + 1 < points.length; i++) {
    const from = points[i] ?? { x: 0, y: 0 };
    const to = points[i + 1] ?? from;
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    if (length > longestLength) {
      longest = i;
      longestLength = length;
    }
  }
  return longest;
}
