// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  addRoad,
  defaultTulip,
  geoPoint,
  type GeoPoint,
  type Road,
  waypointDetails,
} from '@roadbook-maker/core';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { createRouteStore } from '../../state/route-store';
import { RouteStoreProvider } from '../../state/route-store-context';
import type { Selection } from '../selection';
import { useTulipEditing } from './use-tulip-editing';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const LEFT: Road = { end: { x: -60, y: 0 }, type: 'track', handles: [] };
const RIGHT: Road = { end: { x: 60, y: 0 }, type: 'track', handles: [] };

/**
 * Renders the hook on a store with a routed route from a start to a finish, whose tulip has two
 * other roads, and returns the store and the finish.
 */
function renderEditing({ selectFinish = true } = {}) {
  let next = 0;
  const store = createRouteStore({ newId: () => `id-${String(next++)}` });
  const { addControlPoint, applyRouting } = store.getState();
  addControlPoint(at(-3.7, 40.4));
  addControlPoint(at(-3.6, 40.5));
  const [from, to] = store.getState().route.controlPoints;
  if (from === undefined || to === undefined) throw new Error('The route has no ends');
  applyRouting(
    { from, to },
    {
      coordinates: [from.position, at(-3.65, 40.45), to.position],
      suggestedWaypoints: [],
    },
  );
  const finish = waypointDetails(store.getState().route)[1];
  if (finish?.turn === undefined) throw new Error('The finish has no turn');
  store.getState().setWaypointTulip(finish.waypoint.id, {
    ...defaultTulip(finish.turn),
    roads: [LEFT, RIGHT],
  });

  // Each render reads the route as it is now, as App does.
  const selection: Selection = selectFinish ? { at: finish.at, position: finish.position } : null;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RouteStoreProvider store={store}>{children}</RouteStoreProvider>
  );
  const { result } = renderHook(
    () => useTulipEditing(waypointDetails(store.getState().route), selection),
    { wrapper },
  );
  /** The other roads of the finish's tulip, as stored. */
  const storedRoads = () => waypointDetails(store.getState().route)[1]?.waypoint.tulip?.roads;
  return { result, store, finish, storedRoads };
}

describe('useTulipEditing', () => {
  it('can edit the tulip of the selected waypoint, starting with no road selected', () => {
    const { result } = renderEditing();

    expect(result.current.tulipEditable).toBe(true);
    expect(result.current.selectedRoad).toBeNull();
  });

  it('cannot edit a tulip with no waypoint selected', () => {
    const { result } = renderEditing({ selectFinish: false });

    expect(result.current.tulipEditable).toBe(false);
  });

  it('saves the tulip edited in a row', () => {
    const { result, finish, storedRoads } = renderEditing();

    act(() => {
      result.current.changeTulip(finish, { ...defaultTulip(0), roads: [RIGHT] });
    });

    expect(storedRoads()).toEqual([RIGHT]);
  });

  it('removes the selected road, and then selects none', () => {
    const { result, storedRoads } = renderEditing();

    act(() => {
      result.current.selectRoad({ kind: 'road', index: 0 });
    });
    act(() => {
      result.current.removeSelected();
    });

    expect(storedRoads()).toEqual([RIGHT]);
    expect(result.current.selectedRoad).toBeNull();
  });

  it('does not remove the way out', () => {
    const { result, storedRoads } = renderEditing();

    act(() => {
      result.current.selectRoad({ kind: 'roadOut' });
    });
    act(() => {
      result.current.removeSelected();
    });

    expect(storedRoads()).toEqual([LEFT, RIGHT]);
    expect(result.current.selectedRoad).toEqual({ kind: 'roadOut' });
  });

  it('removes nothing with no waypoint selected', () => {
    const { result, storedRoads } = renderEditing({ selectFinish: false });

    act(() => {
      result.current.selectRoad({ kind: 'road', index: 0 });
    });
    act(() => {
      result.current.removeSelected();
    });

    expect(storedRoads()).toEqual([LEFT, RIGHT]);
  });

  it('changes the type of the selected road', () => {
    const { result, storedRoads } = renderEditing();

    act(() => {
      result.current.selectRoad({ kind: 'road', index: 1 });
    });
    act(() => {
      result.current.applyRoadType('tarmacRoad');
    });

    expect(storedRoads()).toEqual([LEFT, { ...RIGHT, type: 'tarmacRoad' }]);
    expect(result.current.selectedRoad).toEqual({ kind: 'road', index: 1 });
  });

  it('changes the type of the way out when it is selected', () => {
    const { result, store } = renderEditing();

    act(() => {
      result.current.selectRoad({ kind: 'roadOut' });
    });
    act(() => {
      result.current.applyRoadType('dualCarriageway');
    });

    const tulip = waypointDetails(store.getState().route)[1]?.waypoint.tulip;
    expect(tulip?.track.roadOut.type).toBe('dualCarriageway');
  });

  it('adds a road of the type when none is selected, and leaves none selected', () => {
    const { result, store, storedRoads } = renderEditing();
    const before = waypointDetails(store.getState().route)[1]?.waypoint.tulip;
    if (before === undefined) throw new Error('The finish has no tulip');

    act(() => {
      result.current.applyRoadType('offTrack');
    });

    expect(storedRoads()).toEqual(addRoad(before, 'offTrack').roads);
    expect(result.current.selectedRoad).toBeNull();
  });

  it('changes nothing with no waypoint selected', () => {
    const { result, storedRoads } = renderEditing({ selectFinish: false });

    act(() => {
      result.current.applyRoadType('offTrack');
    });

    expect(storedRoads()).toEqual([LEFT, RIGHT]);
  });

  it('gives the type of the selected road, and none with no road selected', () => {
    const { result } = renderEditing();
    expect(result.current.selectedRoadType).toBeUndefined();

    act(() => {
      result.current.selectRoad({ kind: 'road', index: 0 });
    });

    expect(result.current.selectedRoadType).toBe('track');
  });

  it('adds a handle to the selected road, in the middle of its longest stretch', () => {
    const { result, storedRoads } = renderEditing();
    act(() => {
      result.current.selectRoad({ kind: 'road', index: 0 });
    });

    act(() => {
      result.current.addHandleToSelectedRoad();
    });

    expect(storedRoads()?.[0]?.handles).toEqual([{ x: -30, y: 0 }]);
    expect(result.current.selectedHandle).toBeNull();
  });

  it('adds no handle with no road selected', () => {
    const { result, storedRoads } = renderEditing();

    act(() => {
      result.current.addHandleToSelectedRoad();
    });

    expect(storedRoads()).toEqual([LEFT, RIGHT]);
  });

  it('removes the selected handle, and then selects none', () => {
    const { result, storedRoads } = renderEditing();
    act(() => {
      result.current.selectRoad({ kind: 'road', index: 1 });
    });
    act(() => {
      result.current.addHandleToSelectedRoad();
    });
    act(() => {
      result.current.selectHandle(0);
    });

    act(() => {
      result.current.removeSelected();
    });

    expect(storedRoads()?.[1]?.handles).toEqual([]);
    expect(result.current.selectedHandle).toBeNull();
  });

  it('removes the selected road, not one of its handles, with no handle selected', () => {
    const { result, storedRoads } = renderEditing();
    act(() => {
      result.current.selectRoad({ kind: 'road', index: 0 });
    });
    act(() => {
      result.current.addHandleToSelectedRoad();
    });

    act(() => {
      result.current.removeSelected();
    });

    expect(storedRoads()).toEqual([RIGHT]);
  });

  it('removes a selected handle of the way out, which cannot be removed itself', () => {
    const { result, store } = renderEditing();
    act(() => {
      result.current.selectRoad({ kind: 'roadOut' });
    });
    act(() => {
      result.current.addHandleToSelectedRoad();
    });
    act(() => {
      result.current.selectHandle(0);
    });

    act(() => {
      result.current.removeSelected();
    });

    const roadOut = waypointDetails(store.getState().route)[1]?.waypoint.tulip?.track.roadOut;
    expect(roadOut?.handles).toEqual([]);
  });
});
