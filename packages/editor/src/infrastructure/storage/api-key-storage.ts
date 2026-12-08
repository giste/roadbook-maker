// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { err, ok, type Result } from '@roadbook-maker/core';

/** The browser storage entry that holds the user's OpenRouteService API key. */
export const ORS_KEY_STORAGE_KEY = 'roadbook-maker.apiKey.openRouteService';

/**
 * Which browser storage to use: `local` keeps the key on this device, `session` only
 * until the tab is closed.
 */
export type StorageKind = 'local' | 'session';

/** The part of the browser's `Storage` interface that this module uses. */
export type KeyStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * Gives the storage of the given kind. It is a function because merely accessing
 * `localStorage` or `sessionStorage` can throw, for example when the browser blocks storage.
 */
export type GetStorage = (kind: StorageKind) => KeyStorage;

/** Why the key could not be saved or removed. */
export type KeyStorageError = { readonly kind: 'storageUnavailable' };

/** Gives the browser's `localStorage` or `sessionStorage`. */
const browserStorage: GetStorage = (kind) => (kind === 'local' ? localStorage : sessionStorage);

/**
 * Reads the saved API key, from localStorage first and then from sessionStorage.
 *
 * Reading must never stop the app, so a storage that cannot be read counts as empty.
 *
 * @param getStorage - Gives the storage to read. Defaults to the browser's; tests pass fakes.
 * @returns The key, or `null` if there is none or no storage can be read.
 */
export function loadKey(getStorage: GetStorage = browserStorage): string | null {
  for (const kind of ['local', 'session'] as const) {
    try {
      const key = getStorage(kind).getItem(ORS_KEY_STORAGE_KEY);
      if (key !== null) return key;
    } catch {
      // This storage cannot be read: try the next one.
    }
  }
  return null;
}

/**
 * Saves the API key, and removes it from the other storage so that only one copy exists.
 *
 * @param key - The key to save.
 * @param remember - `true` to keep it on this device (localStorage), `false` only for
 *   this session (sessionStorage).
 * @param getStorage - Gives the storage to write. Defaults to the browser's; tests pass fakes.
 * @returns `ok` once saved, or a `storageUnavailable` error if the browser blocks storage
 *   or it is full.
 */
export function saveKey(
  key: string,
  remember: boolean,
  getStorage: GetStorage = browserStorage,
): Result<void, KeyStorageError> {
  const target: StorageKind = remember ? 'local' : 'session';
  const other: StorageKind = remember ? 'session' : 'local';
  try {
    getStorage(other).removeItem(ORS_KEY_STORAGE_KEY);
    getStorage(target).setItem(ORS_KEY_STORAGE_KEY, key);
    return ok(undefined);
  } catch {
    return err({ kind: 'storageUnavailable' });
  }
}

/**
 * Removes the API key from both storages.
 *
 * @param getStorage - Gives the storages. Defaults to the browser's; tests pass fakes.
 * @returns `ok` once removed, or a `storageUnavailable` error if the browser blocks storage.
 */
export function clearKey(getStorage: GetStorage = browserStorage): Result<void, KeyStorageError> {
  try {
    getStorage('local').removeItem(ORS_KEY_STORAGE_KEY);
    getStorage('session').removeItem(ORS_KEY_STORAGE_KEY);
    return ok(undefined);
  } catch {
    return err({ kind: 'storageUnavailable' });
  }
}
