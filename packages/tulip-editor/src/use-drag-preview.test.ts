// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { defaultTulip, type Tulip } from '@roadbook-maker/core';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { type RoadEndRef, withRoadEndMoved } from './tulip-edits';
import { useDragPreview } from './use-drag-preview';

const TULIP: Tulip = {
  ...defaultTulip(0),
  roads: [{ end: { x: -60, y: 0 }, type: 'track', handles: [] }],
};

const SIDE_ROAD_END: RoadEndRef = { road: { kind: 'road', index: 0 }, end: 'end' };

describe('useDragPreview', () => {
  it('shows the tulip as it is while nothing is dragged', () => {
    const { result } = renderHook(() => useDragPreview(TULIP, vi.fn()));

    expect(result.current.shown).toBe(TULIP);
  });

  it('shows the dragged end where it is, without saving it', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() => useDragPreview(TULIP, onChange));

    act(() => {
      result.current.move(SIDE_ROAD_END, { x: 40, y: 45 });
    });

    expect(result.current.shown).toEqual(withRoadEndMoved(TULIP, SIDE_ROAD_END, { x: 40, y: 45 }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('gives the edited tulip to onChange on drop, and shows the tulip it is given again', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() => useDragPreview(TULIP, onChange));

    act(() => {
      result.current.move(SIDE_ROAD_END, { x: 40, y: 45 });
      result.current.drop(SIDE_ROAD_END, { x: 50, y: 55 });
    });

    expect(onChange).toHaveBeenCalledExactlyOnceWith(
      withRoadEndMoved(TULIP, SIDE_ROAD_END, { x: 50, y: 55 }),
    );
    // Until the parent passes the edited tulip down, it shows the one it has.
    expect(result.current.shown).toBe(TULIP);
  });

  it('can be dropped without onChange', () => {
    const { result } = renderHook(() => useDragPreview(TULIP, undefined));

    act(() => {
      result.current.drop(SIDE_ROAD_END, { x: 50, y: 55 });
    });

    expect(result.current.shown).toBe(TULIP);
  });
});
