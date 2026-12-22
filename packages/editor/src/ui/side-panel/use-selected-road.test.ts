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
  it('starts on the way out', () => {
    const { result } = renderHook(() => useSelectedRoad(pick()));

    expect(result.current.selectedRoad).toEqual({ kind: 'roadOut' });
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

  it('starts again on the way out when the user picks another point', () => {
    const { result, rerender } = renderHook(({ selection }) => useSelectedRoad(selection), {
      initialProps: { selection: pick() },
    });
    act(() => {
      result.current.selectRoad({ kind: 'road', index: 1 });
    });

    rerender({ selection: pick() });

    expect(result.current.selectedRoad).toEqual({ kind: 'roadOut' });
  });
});
