// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Result } from '@roadbook-maker/core';

import {
  type AppSettings,
  DEFAULT_SETTINGS,
  SETTING_OPTIONS,
  type SettingName,
  type SettingsStorage,
  type SettingsStorageError,
} from '../../ports/settings-storage';
import { readEntry, writeEntries } from './safe-storage';

/** The name of the localStorage entry that holds the settings. */
export const SETTINGS_STORAGE_KEY = 'roadbook-maker.settings';

/**
 * The version of the stored settings (AGENTS.md §7.2). Increase it when their shape changes
 * in a way that old data cannot be read as is.
 */
export const SETTINGS_VERSION = 1;

/** The part of the browser's `Storage` interface that this module uses. */
export type SettingsEntryStorage = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * Gives the storage. It is a function because merely accessing `localStorage` can throw,
 * for example when the browser blocks storage.
 */
export type GetSettingsStorage = () => SettingsEntryStorage;

/** Gives the browser's `localStorage`. */
const browserStorage: GetSettingsStorage = () => localStorage;

/**
 * Every setting's name. `Object.keys` gives `string[]`, because TypeScript cannot know that
 * an object has no other keys; this one is a constant, so it has none.
 */
const SETTING_NAMES = Object.keys(SETTING_OPTIONS) as SettingName[];

/**
 * Tells whether a stored value is one of a setting's options.
 *
 * @param name - The setting.
 * @param value - The stored value, of any type.
 * @returns `true` if `value` is one of `SETTING_OPTIONS[name]`.
 */
function isOption(name: SettingName, value: unknown): boolean {
  const options: readonly unknown[] = SETTING_OPTIONS[name];
  return options.includes(value);
}

/**
 * Turns the stored text into settings. Data that cannot be trusted never stops the app:
 *
 * - no entry, text that is not JSON, or an unknown version: all the defaults;
 * - a setting that is missing or has an unknown value: its default, the others are kept.
 *
 * @param text - The content of the storage entry, or `null` if there is none.
 * @returns The settings, complete.
 */
export function parseStoredSettings(text: string | null): AppSettings {
  if (text === null) return DEFAULT_SETTINGS;

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return DEFAULT_SETTINGS;
  }
  if (typeof data !== 'object' || data === null) return DEFAULT_SETTINGS;

  // `in` checks that the property exists, and lets TypeScript read it.
  if (!('version' in data) || data.version !== SETTINGS_VERSION) return DEFAULT_SETTINGS;

  // Any object can be read by key; a missing key gives `undefined`, which is no option.
  const stored = data as Record<string, unknown>;
  const entries = SETTING_NAMES.map((name) => {
    const value = stored[name];
    return [name, isOption(name, value) ? value : DEFAULT_SETTINGS[name]];
  });
  // `fromEntries` loses which value type goes with which name; `isOption` has checked it.
  return Object.fromEntries(entries) as AppSettings;
}

/**
 * Reads the saved settings. A storage that cannot be read counts as empty.
 *
 * @param getStorage - Gives the storage. Defaults to `localStorage`; tests pass fakes.
 * @returns The settings, with defaults for what is missing or unreadable.
 */
export function loadSettings(getStorage: GetSettingsStorage = browserStorage): AppSettings {
  return parseStoredSettings(readEntry(getStorage, SETTINGS_STORAGE_KEY));
}

/**
 * Saves the settings, with their version.
 *
 * @param settings - The settings to save.
 * @param getStorage - Gives the storage. Defaults to `localStorage`; tests pass fakes.
 * @returns `ok` once saved, or a `storageUnavailable` error if the browser blocks storage or
 *   it is full.
 */
export function saveSettings(
  settings: AppSettings,
  getStorage: GetSettingsStorage = browserStorage,
): Result<void, SettingsStorageError> {
  const text = JSON.stringify({ version: SETTINGS_VERSION, ...settings });
  return writeEntries(() => {
    getStorage().setItem(SETTINGS_STORAGE_KEY, text);
  });
}

/**
 * The {@link SettingsStorage} port, implemented with `localStorage`: the functions above,
 * with their default `getStorage`. `src/main.tsx` gives it to the app.
 */
export const browserSettingsStorage: SettingsStorage = {
  load: () => loadSettings(),
  save: (settings) => saveSettings(settings),
};
