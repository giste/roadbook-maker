// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { err, ok, type Result } from '@roadbook-maker/core';

import type { ApiKeyStorage, KeyStorageError } from '../../ports/api-key-storage';
import type { RoutingProviderId } from '../../routing/routing-providers';

/**
 * The name of the browser storage entry that holds a provider's API key, one per provider.
 *
 * @param providerId - The provider the key is for.
 * @returns For example `roadbook-maker.apiKey.openRouteService`.
 */
export function apiKeyStorageKey(providerId: RoutingProviderId): string {
  return `roadbook-maker.apiKey.${providerId}`;
}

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

/** Gives the browser's `localStorage` or `sessionStorage`. */
const browserStorage: GetStorage = (kind) => (kind === 'local' ? localStorage : sessionStorage);

/**
 * Reads a provider's saved API key, from localStorage first and then from sessionStorage.
 *
 * Reading must never stop the app, so a storage that cannot be read counts as empty.
 *
 * @param providerId - The provider whose key to read.
 * @param getStorage - Gives the storage to read. Defaults to the browser's; tests pass fakes.
 * @returns The key, or `null` if there is none or no storage can be read.
 */
export function loadKey(
  providerId: RoutingProviderId,
  getStorage: GetStorage = browserStorage,
): string | null {
  const entry = apiKeyStorageKey(providerId);
  for (const kind of ['local', 'session'] as const) {
    try {
      const key = getStorage(kind).getItem(entry);
      if (key !== null) return key;
    } catch {
      // This storage cannot be read: try the next one.
    }
  }
  return null;
}

/**
 * Saves a provider's API key, and removes it from the other storage so that only one copy
 * exists.
 *
 * @param providerId - The provider the key is for.
 * @param key - The key to save.
 * @param remember - `true` to keep it on this device (localStorage), `false` only for
 *   this session (sessionStorage).
 * @param getStorage - Gives the storage to write. Defaults to the browser's; tests pass fakes.
 * @returns `ok` once saved, or a `storageUnavailable` error if the browser blocks storage
 *   or it is full.
 */
export function saveKey(
  providerId: RoutingProviderId,
  key: string,
  remember: boolean,
  getStorage: GetStorage = browserStorage,
): Result<void, KeyStorageError> {
  const target: StorageKind = remember ? 'local' : 'session';
  const other: StorageKind = remember ? 'session' : 'local';
  const entry = apiKeyStorageKey(providerId);
  try {
    getStorage(other).removeItem(entry);
    getStorage(target).setItem(entry, key);
    return ok(undefined);
  } catch {
    return err({ kind: 'storageUnavailable' });
  }
}

/**
 * Removes a provider's API key from both storages.
 *
 * @param providerId - The provider whose key to remove.
 * @param getStorage - Gives the storages. Defaults to the browser's; tests pass fakes.
 * @returns `ok` once removed, or a `storageUnavailable` error if the browser blocks storage.
 */
export function clearKey(
  providerId: RoutingProviderId,
  getStorage: GetStorage = browserStorage,
): Result<void, KeyStorageError> {
  const entry = apiKeyStorageKey(providerId);
  try {
    getStorage('local').removeItem(entry);
    getStorage('session').removeItem(entry);
    return ok(undefined);
  } catch {
    return err({ kind: 'storageUnavailable' });
  }
}

/**
 * The {@link ApiKeyStorage} port, implemented with the browser storages: the functions
 * above, with their default `getStorage`. `src/main.tsx` gives it to the app.
 */
export const browserApiKeyStorage: ApiKeyStorage = {
  load: loadKey,
  save: saveKey,
  clear: clearKey,
};
