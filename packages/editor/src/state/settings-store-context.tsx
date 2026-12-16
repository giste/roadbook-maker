// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { createContext, type ReactNode } from 'react';
import { type StoreApi, useStore } from 'zustand';

import type { SettingsState } from './settings-store';
import { useRequiredContext } from './use-required-context';

/** The settings store given to every component below a {@link SettingsStoreProvider}. */
const SettingsStoreContext = createContext<StoreApi<SettingsState> | null>(null);

/** Props of {@link SettingsStoreProvider}. */
export interface SettingsStoreProviderProps {
  /**
   * The store that components below read with {@link useSettingsStore}. The app creates it in
   * `src/main.tsx`; each test creates its own.
   */
  readonly store: StoreApi<SettingsState>;
  readonly children: ReactNode;
}

/** Gives a settings store to every component inside it. */
export function SettingsStoreProvider({ store, children }: SettingsStoreProviderProps) {
  return <SettingsStoreContext value={store}>{children}</SettingsStoreContext>;
}

/**
 * Reads a part of the settings store of the nearest {@link SettingsStoreProvider}, for
 * example `useSettingsStore((state) => state.settings.colorScheme)`. The component renders
 * again only when that part changes.
 *
 * @param selector - Picks the part of the state the component needs.
 * @throws Error if there is no `SettingsStoreProvider` above: a programming error.
 */
export function useSettingsStore<T>(selector: (state: SettingsState) => T): T {
  return useStore(useSettingsStoreApi(), selector);
}

/**
 * Gives the settings store itself, for code that must subscribe to it outside React, such
 * as Mantine's color scheme manager. Components read the settings with
 * {@link useSettingsStore} instead.
 *
 * @throws Error if there is no `SettingsStoreProvider` above: a programming error.
 */
export function useSettingsStoreApi(): StoreApi<SettingsState> {
  const store = useRequiredContext(
    SettingsStoreContext,
    'useSettingsStoreApi',
    'SettingsStoreProvider',
  );
  return store;
}
