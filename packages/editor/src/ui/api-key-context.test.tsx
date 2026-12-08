// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { err, ok } from '@roadbook-maker/core';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { ApiKeyProvider, type ApiKeyStorage, useApiKey } from './api-key-context';

/** A storage kept in memory, that remembers where the key was saved. */
class FakeApiKeyStorage implements ApiKeyStorage {
  key: string | null;
  remember: boolean | null = null;

  constructor(key: string | null = null) {
    this.key = key;
  }

  load() {
    return this.key;
  }

  save(key: string, remember: boolean) {
    this.key = key;
    this.remember = remember;
    return ok(undefined);
  }

  clear() {
    this.key = null;
    return ok(undefined);
  }
}

/** A storage that the browser blocks: nothing can be read, saved or removed. */
const blockedStorage: ApiKeyStorage = {
  load: () => null,
  save: () => err({ kind: 'storageUnavailable' }),
  clear: () => err({ kind: 'storageUnavailable' }),
};

/** Renders `useApiKey` inside an `ApiKeyProvider` with the given storage. */
function renderUseApiKey(storage: ApiKeyStorage) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApiKeyProvider storage={storage}>{children}</ApiKeyProvider>
  );
  return renderHook(() => useApiKey(), { wrapper });
}

describe('useApiKey', () => {
  it('starts with the saved key', () => {
    const { result } = renderUseApiKey(new FakeApiKeyStorage('saved-key'));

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
    expect(storage.key).toBe('new-key');
    expect(storage.remember).toBe(true);
  });

  it('save sets the key in memory and returns the error when storage fails', () => {
    const { result } = renderUseApiKey(blockedStorage);

    let saveResult;
    act(() => {
      saveResult = result.current.save('new-key', false);
    });

    expect(saveResult).toEqual({ ok: false, error: { kind: 'storageUnavailable' } });
    expect(result.current.key).toBe('new-key');
  });

  it('clear forgets the key and removes it from storage', () => {
    const storage = new FakeApiKeyStorage('saved-key');
    const { result } = renderUseApiKey(storage);

    let clearResult;
    act(() => {
      clearResult = result.current.clear();
    });

    expect(clearResult).toEqual({ ok: true, value: undefined });
    expect(result.current.key).toBeNull();
    expect(storage.key).toBeNull();
  });

  it('clear forgets the key and returns the error when storage fails', () => {
    const { result } = renderUseApiKey(blockedStorage);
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

  it('throws when there is no ApiKeyProvider', () => {
    expect(() => renderHook(() => useApiKey())).toThrow(
      'useApiKey() must be used inside an ApiKeyProvider',
    );
  });
});
