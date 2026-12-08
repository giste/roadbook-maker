// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Result } from '@roadbook-maker/core';
import { createContext, type ReactNode, use, useCallback, useMemo, useState } from 'react';

import type { KeyStorageError } from '../infrastructure/storage/api-key-storage';

/**
 * Where the API key is kept between visits. The app uses the browser storage
 * (`src/infrastructure/storage/api-key-storage.ts`); tests use fakes.
 */
export interface ApiKeyStorage {
  /** Reads the saved key, or `null` if there is none or it cannot be read. */
  load(): string | null;
  /** Saves the key on this device (`remember`) or only for this session. */
  save(key: string, remember: boolean): Result<void, KeyStorageError>;
  /** Removes the saved key. */
  clear(): Result<void, KeyStorageError>;
}

/** What {@link useApiKey} returns. */
export interface ApiKeyContextValue {
  /** The OpenRouteService API key, or `null` if the user has not entered one. */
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

/** The API key given to every component below an {@link ApiKeyProvider}. */
const ApiKeyContext = createContext<ApiKeyContextValue | null>(null);

/** Props of {@link ApiKeyProvider}. */
export interface ApiKeyProviderProps {
  /** Where the key is loaded from when the provider starts, and saved to. */
  readonly storage: ApiKeyStorage;
  readonly children: ReactNode;
}

/**
 * Loads the API key once and gives it to every component inside it, with functions to
 * change it. Components re-render when the key changes.
 */
export function ApiKeyProvider({ storage, children }: ApiKeyProviderProps) {
  // The function form runs `load` only on the first render, not on every render.
  const [key, setKey] = useState<string | null>(() => storage.load());

  const save = useCallback(
    (newKey: string, remember: boolean) => {
      setKey(newKey);
      return storage.save(newKey, remember);
    },
    [storage],
  );

  const clear = useCallback(() => {
    setKey(null);
    return storage.clear();
  }, [storage]);

  // The same object while nothing changes, so components below do not re-render for nothing.
  const value = useMemo(() => ({ key, save, clear }), [key, save, clear]);

  return <ApiKeyContext value={value}>{children}</ApiKeyContext>;
}

/**
 * Returns the API key of the nearest {@link ApiKeyProvider}, and functions to change it.
 *
 * @throws Error if there is no `ApiKeyProvider` above: a programming error.
 */
export function useApiKey(): ApiKeyContextValue {
  const value = use(ApiKeyContext);
  if (value === null) {
    throw new Error('useApiKey() must be used inside an ApiKeyProvider');
  }
  return value;
}
