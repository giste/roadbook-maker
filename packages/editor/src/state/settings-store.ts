// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Result } from '@roadbook-maker/core';
import { createStore, type StoreApi } from 'zustand/vanilla';

import type {
  AppSettings,
  SettingName,
  SettingsStorage,
  SettingsStorageError,
} from '../ports/settings-storage';

/** What the settings store holds, and the actions that change it. */
export interface SettingsState {
  /** The user's settings, complete: defaults fill in what was never chosen. */
  readonly settings: AppSettings;

  /**
   * Changes one setting and saves the settings. The app uses the new value even when saving
   * fails: it only is not remembered for the next visit.
   *
   * @param name - The setting, for example `'colorScheme'`.
   * @param value - Its new value: one of the setting's options, checked by its type.
   * @returns `ok` once saved, or why the settings could not be saved.
   */
  readonly setSetting: <Name extends SettingName>(
    name: Name,
    value: AppSettings[Name],
  ) => Result<void, SettingsStorageError>;
}

/**
 * Creates the settings store, starting with the saved settings.
 *
 * @param storage - Where the settings are read from now and saved to on every change.
 */
export function createSettingsStore(storage: SettingsStorage): StoreApi<SettingsState> {
  return createStore<SettingsState>()((set, get) => ({
    settings: storage.load(),
    setSetting: (name, value) => {
      set((state) => ({ settings: { ...state.settings, [name]: value } }));
      return storage.save(get().settings);
    },
  }));
}
