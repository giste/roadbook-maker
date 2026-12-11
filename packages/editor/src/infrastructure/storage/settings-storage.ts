// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { err, ok, type Result } from '@roadbook-maker/core';

import {
  type AppSettings,
  COLOR_SCHEME_SETTINGS,
  DEFAULT_SETTINGS,
  MAP_THEME_SETTINGS,
  type SettingsStorage,
  type SettingsStorageError,
} from '../../ports/settings-storage';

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
 * Reads a setting whose value is one of a list.
 *
 * @param data - The stored object.
 * @param key - The setting's name.
 * @param allowed - The values it may have.
 * @param fallback - Its default, given when it is missing or not one of `allowed`.
 * @returns The stored value if it is allowed, else `fallback`.
 */
function readOneOf<T extends string>(
  data: object,
  key: string,
  allowed: readonly T[],
  fallback: T,
): T {
  // Any object can be read by key; a missing key gives `undefined`, which is not allowed.
  const value = (data as Record<string, unknown>)[key];
  return allowed.find((option) => option === value) ?? fallback;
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

  return {
    colorScheme: readOneOf(
      data,
      'colorScheme',
      COLOR_SCHEME_SETTINGS,
      DEFAULT_SETTINGS.colorScheme,
    ),
    mapTheme: readOneOf(data, 'mapTheme', MAP_THEME_SETTINGS, DEFAULT_SETTINGS.mapTheme),
  };
}

/**
 * Reads the saved settings. A storage that cannot be read counts as empty.
 *
 * @param getStorage - Gives the storage. Defaults to `localStorage`; tests pass fakes.
 * @returns The settings, with defaults for what is missing or unreadable.
 */
export function loadSettings(getStorage: GetSettingsStorage = browserStorage): AppSettings {
  try {
    return parseStoredSettings(getStorage().getItem(SETTINGS_STORAGE_KEY));
  } catch {
    return DEFAULT_SETTINGS;
  }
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
  try {
    const text = JSON.stringify({ version: SETTINGS_VERSION, ...settings });
    getStorage().setItem(SETTINGS_STORAGE_KEY, text);
    return ok(undefined);
  } catch {
    return err({ kind: 'storageUnavailable' });
  }
}

/**
 * The {@link SettingsStorage} port, implemented with `localStorage`: the functions above,
 * with their default `getStorage`. `src/main.tsx` gives it to the app.
 */
export const browserSettingsStorage: SettingsStorage = {
  load: () => loadSettings(),
  save: (settings) => saveSettings(settings),
};
