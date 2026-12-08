// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { afterEach, describe, expect, it } from 'vitest';

import {
  clearKey,
  type GetStorage,
  type KeyStorage,
  loadKey,
  ORS_KEY_STORAGE_KEY,
  saveKey,
  type StorageKind,
} from './api-key-storage';

/** A storage kept in memory, like the browser's. */
function memoryStorage(entries: Record<string, string> = {}): KeyStorage {
  const items = new Map(Object.entries(entries));
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  };
}

/** A storage whose every method throws, as when the browser blocks storage. */
const blockedStorage: KeyStorage = {
  getItem: () => {
    throw new Error('Storage is blocked');
  },
  setItem: () => {
    throw new Error('Storage is blocked');
  },
  removeItem: () => {
    throw new Error('Storage is blocked');
  },
};

/** Gives the fake storages, by kind. */
const storages =
  (local: KeyStorage, session: KeyStorage): GetStorage =>
  (kind: StorageKind) =>
    kind === 'local' ? local : session;

/** A `GetStorage` that throws on access, as `localStorage` does when blocked. */
const throwingGetStorage: GetStorage = () => {
  throw new Error('SecurityError');
};

describe('loadKey', () => {
  it('returns null when no key is saved', () => {
    expect(loadKey(storages(memoryStorage(), memoryStorage()))).toBeNull();
  });

  it('returns the key from localStorage', () => {
    const local = memoryStorage({ [ORS_KEY_STORAGE_KEY]: 'local-key' });

    expect(loadKey(storages(local, memoryStorage()))).toBe('local-key');
  });

  it('returns the key from sessionStorage', () => {
    const session = memoryStorage({ [ORS_KEY_STORAGE_KEY]: 'session-key' });

    expect(loadKey(storages(memoryStorage(), session))).toBe('session-key');
  });

  it('returns the key from sessionStorage when localStorage cannot be read', () => {
    const session = memoryStorage({ [ORS_KEY_STORAGE_KEY]: 'session-key' });

    expect(loadKey(storages(blockedStorage, session))).toBe('session-key');
  });

  it('returns null when accessing the storage throws', () => {
    expect(loadKey(throwingGetStorage)).toBeNull();
  });
});

describe('saveKey', () => {
  it('with remember, saves the key in localStorage and removes it from sessionStorage', () => {
    const local = memoryStorage();
    const session = memoryStorage({ [ORS_KEY_STORAGE_KEY]: 'old-key' });

    const result = saveKey('new-key', true, storages(local, session));

    expect(result).toEqual({ ok: true, value: undefined });
    expect(local.getItem(ORS_KEY_STORAGE_KEY)).toBe('new-key');
    expect(session.getItem(ORS_KEY_STORAGE_KEY)).toBeNull();
  });

  it('without remember, saves the key in sessionStorage and removes it from localStorage', () => {
    const local = memoryStorage({ [ORS_KEY_STORAGE_KEY]: 'old-key' });
    const session = memoryStorage();

    const result = saveKey('new-key', false, storages(local, session));

    expect(result).toEqual({ ok: true, value: undefined });
    expect(session.getItem(ORS_KEY_STORAGE_KEY)).toBe('new-key');
    expect(local.getItem(ORS_KEY_STORAGE_KEY)).toBeNull();
  });

  it('returns storageUnavailable when the storage throws', () => {
    expect(saveKey('key', true, storages(blockedStorage, blockedStorage))).toEqual({
      ok: false,
      error: { kind: 'storageUnavailable' },
    });
  });

  it('returns storageUnavailable when accessing the storage throws', () => {
    expect(saveKey('key', false, throwingGetStorage)).toEqual({
      ok: false,
      error: { kind: 'storageUnavailable' },
    });
  });
});

describe('clearKey', () => {
  it('removes the key from both storages', () => {
    const local = memoryStorage({ [ORS_KEY_STORAGE_KEY]: 'local-key' });
    const session = memoryStorage({ [ORS_KEY_STORAGE_KEY]: 'session-key' });

    const result = clearKey(storages(local, session));

    expect(result).toEqual({ ok: true, value: undefined });
    expect(local.getItem(ORS_KEY_STORAGE_KEY)).toBeNull();
    expect(session.getItem(ORS_KEY_STORAGE_KEY)).toBeNull();
  });

  it('returns storageUnavailable when the storage throws', () => {
    expect(clearKey(storages(blockedStorage, blockedStorage))).toEqual({
      ok: false,
      error: { kind: 'storageUnavailable' },
    });
  });
});

describe('with the browser storages', () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('saves, loads and clears the key', () => {
    expect(saveKey('browser-key', true).ok).toBe(true);
    expect(localStorage.getItem(ORS_KEY_STORAGE_KEY)).toBe('browser-key');
    expect(loadKey()).toBe('browser-key');

    expect(clearKey().ok).toBe(true);
    expect(loadKey()).toBeNull();
  });
});
