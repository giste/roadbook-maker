// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { RoadRef } from '@roadbook-maker/tulip-editor';
import { useState } from 'react';

import type { Selection } from '../selection';

/** What {@link useSelectedRoad} returns. */
export interface SelectedRoad {
  /** The road selected in the selected waypoint's tulip, or null for none. */
  readonly selectedRoad: RoadRef | null;
  /** Selects a road of the selected waypoint's tulip, or none with null; no handle is selected. */
  readonly selectRoad: (road: RoadRef | null) => void;
  /** The index of the handle selected in the selected road, or null for none. */
  readonly selectedHandle: number | null;
  /** Selects a handle of the selected road, by its index, or none with null. */
  readonly selectHandle: (handle: number | null) => void;
}

/** What the user chose in a tulip, and the selection they chose it in. */
interface Chosen {
  readonly selection: Selection;
  readonly road: RoadRef | null;
  readonly handle: number | null;
}

/**
 * The road selected in the tulip of the selected waypoint, and the handle selected in that
 * road, shared by the roadbook, which draws them, and the controls that act on them. Each time
 * the user picks a point (a new `selection`), nothing is selected: a road belongs to the
 * selection it was chosen in. A handle belongs to its road: selecting a road, even the same
 * one, selects no handle. With no road, the road type buttons add roads.
 */
export function useSelectedRoad(selection: Selection): SelectedRoad {
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const current = chosen !== null && chosen.selection === selection ? chosen : null;
  return {
    selectedRoad: current?.road ?? null,
    selectRoad: (road) => {
      setChosen({ selection, road, handle: null });
    },
    selectedHandle: current?.handle ?? null,
    selectHandle: (handle) => {
      setChosen({ selection, road: current?.road ?? null, handle });
    },
  };
}
