// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Result } from '@roadbook-maker/core';
import { createStore, type StoreApi } from 'zustand/vanilla';

import type {
  AppSettings,
  ColorSchemeSetting,
  SettingsStorage,
  SettingsStorageError,
} from '../ports/settings-storage';

/** What the settings store holds, and the actions that change it. */
export interface SettingsState {
  /** The user's settings, complete: defaults fill in what was never chosen. */
  readonly settings: AppSettings;

  /**
   * Changes the colour scheme and saves the settings. The app uses the new scheme even when
   * saving fails: it only is not remembered for the next visit.
   *
   * @returns `ok` once saved, or why the settings could not be saved.
   */
  readonly setColorScheme: (colorScheme: ColorSchemeSetting) => Result<void, SettingsStorageError>;
}

/**
 * Creates the settings store, starting with the saved settings.
 *
 * @param storage - Where the settings are read from now and saved to on every change.
 */
export function createSettingsStore(storage: SettingsStorage): StoreApi<SettingsState> {
  return createStore<SettingsState>()((set, get) => ({
    settings: storage.load(),

    setColorScheme: (colorScheme) => {
      set((state) => ({ settings: { ...state.settings, colorScheme } }));
      return storage.save(get().settings);
    },
  }));
}
