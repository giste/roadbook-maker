// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { RoadRef } from '@roadbook-maker/tulip-editor';
import { useState } from 'react';

import type { Selection } from '../selection';

/** The road selected when the user picks a waypoint: its way out, the road most often edited. */
const WAY_OUT: RoadRef = { kind: 'roadOut' };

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
 * it starts again on the way out: a road belongs to the selection it was chosen in.
 */
export function useSelectedRoad(selection: Selection): SelectedRoad {
  // The road the user chose, and the selection they chose it in.
  const [chosen, setChosen] = useState<{ selection: Selection; road: RoadRef | null } | null>(null);
  return {
    selectedRoad: chosen !== null && chosen.selection === selection ? chosen.road : WAY_OUT,
    selectRoad: (road) => {
      setChosen({ selection, road });
    },
  };
}
