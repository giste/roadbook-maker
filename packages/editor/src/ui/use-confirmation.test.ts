// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useConfirmation } from './use-confirmation';

/** Renders the hook with a fake action. */
function renderConfirmation() {
  const onConfirm = vi.fn<(value: string) => void>();
  const { result } = renderHook(() => useConfirmation(onConfirm));
  return { result, onConfirm };
}

describe('useConfirmation', () => {
  it('starts closed, with nothing asked', () => {
    const { result } = renderConfirmation();

    expect(result.current.opened).toBe(false);
    expect(result.current.asked).toBeNull();
  });

  it('opens when it asks, without acting yet', () => {
    const { result, onConfirm } = renderConfirmation();

    act(() => {
      result.current.ask('a');
    });

    expect(result.current.opened).toBe(true);
    expect(result.current.asked).toBe('a');
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('acts on the value asked when the user confirms, and closes', () => {
    const { result, onConfirm } = renderConfirmation();
    act(() => {
      result.current.ask('a');
    });

    act(() => {
      result.current.confirm();
    });

    expect(onConfirm).toHaveBeenCalledExactlyOnceWith('a');
    expect(result.current.opened).toBe(false);
  });

  it('closes without acting when the user cancels', () => {
    const { result, onConfirm } = renderConfirmation();
    act(() => {
      result.current.ask('a');
    });

    act(() => {
      result.current.cancel();
    });

    expect(onConfirm).not.toHaveBeenCalled();
    expect(result.current.opened).toBe(false);
  });

  it('keeps the value asked after the answer, for the closing dialog', () => {
    const { result } = renderConfirmation();
    act(() => {
      result.current.ask('a');
    });

    act(() => {
      result.current.cancel();
    });

    expect(result.current.asked).toBe('a');
  });

  it('does not act again on a second confirm', () => {
    const { result, onConfirm } = renderConfirmation();
    act(() => {
      result.current.ask('a');
    });
    act(() => {
      result.current.confirm();
    });

    act(() => {
      result.current.confirm();
    });

    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
