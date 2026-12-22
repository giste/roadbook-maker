// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { RoadRef } from '@roadbook-maker/tulip-editor';
import { useState } from 'react';

import type { Selection } from '../selection';

/** What {@link useSelectedRoad} returns. */
export interface SelectedRoad {
  /** The road selected in the selected waypoint's tulip, or null for none. */
  readonly selectedRoad: RoadRef | null;
  /** Selects a road of the selected waypoint's tulip, or none with null. */
  readonly selectRoad: (road: RoadRef | null) => void;
}

/**
 * The road selected in the tulip of the selected waypoint, shared by the roadbook, which draws
 * it, and the controls that act on it. Each time the user picks a point (a new `selection`),
 * no road is selected: a road belongs to the selection it was chosen in. With none, the road
 * type buttons add roads.
 */
export function useSelectedRoad(selection: Selection): SelectedRoad {
  // The road the user chose, and the selection they chose it in.
  const [chosen, setChosen] = useState<{ selection: Selection; road: RoadRef | null } | null>(null);
  return {
    selectedRoad: chosen !== null && chosen.selection === selection ? chosen.road : null,
    selectRoad: (road) => {
      setChosen({ selection, road });
    },
  };
}
