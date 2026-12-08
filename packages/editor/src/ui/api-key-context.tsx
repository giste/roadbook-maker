// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Result } from '@roadbook-maker/core';
import { createContext, type ReactNode, use, useCallback, useMemo, useState } from 'react';

import type { KeyStorageError } from '../infrastructure/storage/api-key-storage';
import { ROUTING_PROVIDER_IDS, type RoutingProviderId } from '../routing/routing-providers';

/**
 * Where API keys are kept between visits, one per provider. The app uses the browser
 * storage (`src/infrastructure/storage/api-key-storage.ts`); tests use fakes.
 */
export interface ApiKeyStorage {
  /** Reads a provider's saved key, or `null` if there is none or it cannot be read. */
  load(providerId: RoutingProviderId): string | null;
  /** Saves a provider's key on this device (`remember`) or only for this session. */
  save(
    providerId: RoutingProviderId,
    key: string,
    remember: boolean,
  ): Result<void, KeyStorageError>;
  /** Removes a provider's saved key. */
  clear(providerId: RoutingProviderId): Result<void, KeyStorageError>;
}

/** What {@link useApiKey} returns: one provider's key, and functions to change it. */
export interface ApiKeyContextValue {
  /** The provider's API key, or `null` if the user has not entered one. */
  readonly key: string | null;
  /**
   * Sets the key and saves it. The key is set even if saving fails, so it works until
   * the tab is closed.
   *
   * @param key - The key the user entered.
   * @param remember - `true` to keep it on this device, `false` only for this session.
   * @returns `ok`, or why the key could not be saved, so the UI can tell the user.
   */
  save(key: string, remember: boolean): Result<void, KeyStorageError>;
  /**
   * Forgets the key and removes it from storage. The key is forgotten even if removing
   * it fails.
   *
   * @returns `ok`, or why the key could not be removed from storage.
   */
  clear(): Result<void, KeyStorageError>;
}

/** The API key of each provider. */
type ApiKeys = Record<RoutingProviderId, string | null>;

/**
 * What the provider shares: every key, and functions that take the provider. The functions
 * are properties, not methods, because `useApiKey` takes them out of the object.
 */
interface AllApiKeys {
  readonly keys: ApiKeys;
  readonly save: (
    providerId: RoutingProviderId,
    key: string,
    remember: boolean,
  ) => Result<void, KeyStorageError>;
  readonly clear: (providerId: RoutingProviderId) => Result<void, KeyStorageError>;
}

/** The API keys given to every component below an {@link ApiKeyProvider}. */
const ApiKeyContext = createContext<AllApiKeys | null>(null);

/** Props of {@link ApiKeyProvider}. */
export interface ApiKeyProviderProps {
  /** Where the keys are loaded from when the provider starts, and saved to. */
  readonly storage: ApiKeyStorage;
  readonly children: ReactNode;
}

/** Reads the saved key of every provider. */
function loadAll(storage: ApiKeyStorage): ApiKeys {
  // fromEntries returns a plain record of strings; every provider has an entry, so the
  // cast to ApiKeys is safe.
  return Object.fromEntries(
    ROUTING_PROVIDER_IDS.map((providerId) => [providerId, storage.load(providerId)]),
  ) as ApiKeys;
}

/**
 * Loads the API key of every provider once and gives them to every component inside it,
 * with functions to change them. Components re-render when a key changes.
 */
export function ApiKeyProvider({ storage, children }: ApiKeyProviderProps) {
  // The function form runs `loadAll` only on the first render, not on every render.
  const [keys, setKeys] = useState<ApiKeys>(() => loadAll(storage));

  const save = useCallback(
    (providerId: RoutingProviderId, key: string, remember: boolean) => {
      // A new object with only this provider's key changed: React state is never mutated.
      setKeys((previous) => ({ ...previous, [providerId]: key }));
      return storage.save(providerId, key, remember);
    },
    [storage],
  );

  const clear = useCallback(
    (providerId: RoutingProviderId) => {
      setKeys((previous) => ({ ...previous, [providerId]: null }));
      return storage.clear(providerId);
    },
    [storage],
  );

  // The same object while nothing changes, so components below do not re-render for nothing.
  const value = useMemo(() => ({ keys, save, clear }), [keys, save, clear]);

  return <ApiKeyContext value={value}>{children}</ApiKeyContext>;
}

/**
 * Returns a provider's API key, from the nearest {@link ApiKeyProvider}, and functions to
 * change it.
 *
 * @param providerId - The provider whose key to use.
 * @throws Error if there is no `ApiKeyProvider` above: a programming error.
 */
export function useApiKey(providerId: RoutingProviderId): ApiKeyContextValue {
  const all = use(ApiKeyContext);
  if (all === null) {
    throw new Error('useApiKey() must be used inside an ApiKeyProvider');
  }
  const { keys, save, clear } = all;
  const key = keys[providerId];
  return useMemo(
    () => ({
      key,
      save: (newKey: string, remember: boolean) => save(providerId, newKey, remember),
      clear: () => clear(providerId),
    }),
    [key, providerId, save, clear],
  );
}
