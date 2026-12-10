// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { FakeApiKeyStorage } from '../test/fake-api-key-storage';
import type { ApiKeyStorage } from '../ports/api-key-storage';
import { ApiKeyProvider, useApiKey } from './api-key-context';

/** A storage that the browser blocks: nothing can be saved or removed. */
function blockedStorage(): FakeApiKeyStorage {
  const storage = new FakeApiKeyStorage();
  storage.blocked = true;
  return storage;
}

/** Renders `useApiKey` for OpenRouteService inside an `ApiKeyProvider` with the given storage. */
function renderUseApiKey(storage: ApiKeyStorage) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApiKeyProvider storage={storage}>{children}</ApiKeyProvider>
  );
  return renderHook(() => useApiKey('openRouteService'), { wrapper });
}

describe('useApiKey', () => {
  it('starts with the saved key', () => {
    const { result } = renderUseApiKey(new FakeApiKeyStorage({ openRouteService: 'saved-key' }));

    expect(result.current.key).toBe('saved-key');
  });

  it('starts with null when no key is saved', () => {
    const { result } = renderUseApiKey(new FakeApiKeyStorage());

    expect(result.current.key).toBeNull();
  });

  it('save sets the key and saves it where asked', () => {
    const storage = new FakeApiKeyStorage();
    const { result } = renderUseApiKey(storage);

    let saveResult;
    act(() => {
      saveResult = result.current.save('new-key', true);
    });

    expect(saveResult).toEqual({ ok: true, value: undefined });
    expect(result.current.key).toBe('new-key');
    expect(storage.keys.get('openRouteService')).toBe('new-key');
    expect(storage.remember).toBe(true);
  });

  it('save sets the key in memory and returns the error when storage fails', () => {
    const { result } = renderUseApiKey(blockedStorage());

    let saveResult;
    act(() => {
      saveResult = result.current.save('new-key', false);
    });

    expect(saveResult).toEqual({ ok: false, error: { kind: 'storageUnavailable' } });
    expect(result.current.key).toBe('new-key');
  });

  it('clear forgets the key and removes it from storage', () => {
    const storage = new FakeApiKeyStorage({ openRouteService: 'saved-key' });
    const { result } = renderUseApiKey(storage);

    let clearResult;
    act(() => {
      clearResult = result.current.clear();
    });

    expect(clearResult).toEqual({ ok: true, value: undefined });
    expect(result.current.key).toBeNull();
    expect(storage.keys.get('openRouteService')).toBeUndefined();
  });

  it('clear forgets the key and returns the error when storage fails', () => {
    const { result } = renderUseApiKey(blockedStorage());
    act(() => {
      result.current.save('new-key', false);
    });

    let clearResult;
    act(() => {
      clearResult = result.current.clear();
    });

    expect(clearResult).toEqual({ ok: false, error: { kind: 'storageUnavailable' } });
    expect(result.current.key).toBeNull();
  });

  it('keeps the same value while the key does not change', () => {
    const { result, rerender } = renderUseApiKey(new FakeApiKeyStorage());
    const first = result.current;

    rerender();

    expect(result.current).toBe(first);
  });

  it('throws when there is no ApiKeyProvider', () => {
    expect(() => renderHook(() => useApiKey('openRouteService'))).toThrow(
      'useApiKey() must be used inside an ApiKeyProvider',
    );
  });
});
