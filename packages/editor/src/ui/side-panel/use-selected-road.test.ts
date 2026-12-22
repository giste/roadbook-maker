// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { controlPointId, geoPoint } from '@roadbook-maker/core';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { Selection } from '../selection';
import { useSelectedRoad } from './use-selected-road';

const POSITION = geoPoint({ lon: -3.7, lat: 40.4 });

/** A selected point; each call makes a new one, as each pick in the app does. */
function pick(): Selection {
  if (!POSITION.ok) throw new Error('Invalid test point');
  return { at: { control: controlPointId('a'), offset: 0 }, position: POSITION.value };
}

describe('useSelectedRoad', () => {
  it('starts with no road selected', () => {
    const { result } = renderHook(() => useSelectedRoad(pick()));

    expect(result.current.selectedRoad).toBeNull();
  });

  it('keeps the road the user selects, or none', () => {
    const selection = pick();
    const { result } = renderHook(() => useSelectedRoad(selection));

    act(() => {
      result.current.selectRoad({ kind: 'road', index: 1 });
    });
    expect(result.current.selectedRoad).toEqual({ kind: 'road', index: 1 });

    act(() => {
      result.current.selectRoad(null);
    });
    expect(result.current.selectedRoad).toBeNull();
  });

  it('starts again with no road when the user picks another point', () => {
    const { result, rerender } = renderHook(({ selection }) => useSelectedRoad(selection), {
      initialProps: { selection: pick() },
    });
    act(() => {
      result.current.selectRoad({ kind: 'road', index: 1 });
    });

    rerender({ selection: pick() });

    expect(result.current.selectedRoad).toBeNull();
  });

  it('keeps the handle the user selects in the selected road', () => {
    const selection = pick();
    const { result } = renderHook(() => useSelectedRoad(selection));
    act(() => {
      result.current.selectRoad({ kind: 'roadOut' });
    });

    act(() => {
      result.current.selectHandle(2);
    });

    expect(result.current.selectedRoad).toEqual({ kind: 'roadOut' });
    expect(result.current.selectedHandle).toBe(2);
  });

  it('selects no handle when the user selects a road, even the same one', () => {
    const selection = pick();
    const { result } = renderHook(() => useSelectedRoad(selection));
    act(() => {
      result.current.selectRoad({ kind: 'roadOut' });
      result.current.selectHandle(0);
    });

    act(() => {
      result.current.selectRoad({ kind: 'roadOut' });
    });

    expect(result.current.selectedHandle).toBeNull();
  });

  it('selects no handle when the user picks another point', () => {
    const { result, rerender } = renderHook(({ selection }) => useSelectedRoad(selection), {
      initialProps: { selection: pick() },
    });
    act(() => {
      result.current.selectRoad({ kind: 'roadOut' });
      result.current.selectHandle(0);
    });

    rerender({ selection: pick() });

    expect(result.current.selectedHandle).toBeNull();
  });
});
