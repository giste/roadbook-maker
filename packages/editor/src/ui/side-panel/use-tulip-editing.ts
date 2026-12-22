// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  addHandle,
  addRoad,
  removeHandle,
  removeRoad,
  type RoadType,
  setRoadType,
  type Tulip,
  tulipOf,
  type WaypointDetails,
} from '@roadbook-maker/core';
import type { RoadRef } from '@roadbook-maker/tulip-editor';

import { useRouteStore } from '../../state/route-store-context';
import { isSelected, type Selection } from '../selection';
import { useSelectedRoad } from './use-selected-road';

/** What {@link useTulipEditing} returns, for the roadbook and the tulip controls. */
export interface TulipEditing {
  /** Whether a waypoint is selected whose tulip can be edited: its turn is known. */
  readonly tulipEditable: boolean;
  /** The road selected in that tulip, or null for none. */
  readonly selectedRoad: RoadRef | null;
  /** Selects a road of that tulip, or none with null. */
  readonly selectRoad: (road: RoadRef | null) => void;
  /** The index of the handle selected in the selected road, or null for none. */
  readonly selectedHandle: number | null;
  /** Selects a handle of the selected road, or none with null. */
  readonly selectHandle: (handle: number | null) => void;
  /** The type of the selected road, or undefined with none. */
  readonly selectedRoadType: RoadType | undefined;
  /** Saves the tulip the user edited in the row of `waypoint`. */
  readonly changeTulip: (waypoint: WaypointDetails, tulip: Tulip) => void;
  /**
   * Removes what is selected: the selected handle, or with none, the selected road, if it is one
   * of the tulip's other roads (the way in and the way out are always there). Then nothing is
   * selected in its place: no handle, or no road.
   */
  readonly removeSelected: () => void;
  /**
   * Makes the selected road of type `type`, or, with none selected, adds a road of that type
   * (see core's `addRoad`). The road added is not selected, so the next type adds another.
   */
  readonly applyRoadType: (type: RoadType) => void;
  /**
   * Adds a handle to the selected road, in the middle of its longest stretch (see core's
   * `addHandle`). No handle is selected then, since the indices may change.
   */
  readonly addHandleToSelectedRoad: () => void;
}

/**
 * Editing the tulip of the selected waypoint: which of its roads is selected, and the changes
 * the user makes, saved through the route store.
 *
 * @param waypoints - The route's waypoints, with their turns (core's `waypointDetails`).
 * @param selection - What the user selected; the tulip edited is the selected waypoint's.
 */
export function useTulipEditing(
  waypoints: readonly WaypointDetails[],
  selection: Selection,
): TulipEditing {
  const setWaypointTulip = useRouteStore((state) => state.setWaypointTulip);
  const { selectedRoad, selectRoad, selectedHandle, selectHandle } = useSelectedRoad(selection);
  // The selected waypoint, while its tulip can be edited.
  const edited = waypoints.find(
    (entry) => isSelected(selection, entry.at, entry.position) && entry.turn !== undefined,
  );

  // The edited tulip: the one the user drew, or the default one.
  const tulip = edited?.turn === undefined ? undefined : tulipOf(edited.waypoint, edited.turn);
  const selected =
    selectedRoad === null || tulip === undefined
      ? undefined
      : selectedRoad.kind === 'roadOut'
        ? tulip.track.roadOut
        : tulip.roads[selectedRoad.index];

  /** Saves what `change` makes of the edited tulip; nothing, with no tulip to edit. */
  const editTulip = (change: (tulip: Tulip) => Tulip) => {
    if (edited === undefined || tulip === undefined) return;
    setWaypointTulip(edited.waypoint.id, change(tulip));
  };

  return {
    tulipEditable: edited !== undefined,
    selectedRoad,
    selectRoad,
    selectedHandle,
    selectHandle,
    selectedRoadType: selected?.type,
    changeTulip: (waypoint, tulip) => {
      setWaypointTulip(waypoint.waypoint.id, tulip);
    },
    removeSelected: () => {
      if (selectedRoad === null) return;
      if (selectedHandle !== null) {
        editTulip((current) => removeHandle(current, selectedRoad, selectedHandle));
        selectHandle(null);
      } else if (selectedRoad.kind === 'road') {
        const { index } = selectedRoad;
        editTulip((current) => removeRoad(current, index));
        selectRoad(null);
      }
    },
    applyRoadType: (type) => {
      editTulip((current) =>
        selectedRoad === null ? addRoad(current, type) : setRoadType(current, selectedRoad, type),
      );
    },
    addHandleToSelectedRoad: () => {
      if (selectedRoad === null) return;
      editTulip((current) => addHandle(current, selectedRoad));
      selectHandle(null);
    },
  };
}
