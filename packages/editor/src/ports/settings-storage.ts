// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Result } from '@roadbook-maker/core';

/**
 * Every setting the user can choose (AGENTS.md §7.2), with the values it may have. The
 * types below come from this table, and the storage reads every setting in it. A new
 * setting is a new entry here and its default in {@link DEFAULT_SETTINGS}.
 */
export const SETTING_OPTIONS = {
  /**
   * The app's colour scheme: always light, always dark, or `auto` to follow the system
   * setting. The same values as Mantine's color schemes.
   */
  colorScheme: ['light', 'dark', 'auto'],
  /**
   * Whether the map is drawn light or dark: always light, always dark, or `app` to follow
   * the app's colour scheme, as it is shown (light or dark).
   */
  mapTheme: ['light', 'dark', 'app'],
  /**
   * The distance from the previous waypoint, in metres, below which the roadbook highlights
   * a waypoint, as one that comes soon: from 100 m to 500 m, in steps of 50 m, as Roadbook
   * Navigator's settings offer.
   */
  shortDistance: [100, 150, 200, 250, 300, 350, 400, 450, 500],
} as const;

/** The name of a setting: a key of {@link SETTING_OPTIONS}. */
export type SettingName = keyof typeof SETTING_OPTIONS;

/** The user's settings: one of its options for each setting of {@link SETTING_OPTIONS}. */
export type AppSettings = {
  readonly [Name in SettingName]: (typeof SETTING_OPTIONS)[Name][number];
};

/** A value of the `colorScheme` setting. */
export type ColorSchemeSetting = AppSettings['colorScheme'];

/** A value of the `mapTheme` setting. */
export type MapThemeSetting = AppSettings['mapTheme'];

/** A value of the `shortDistance` setting, in metres. */
export type ShortDistanceSetting = AppSettings['shortDistance'];

/** The settings the app uses until the user changes them. */
export const DEFAULT_SETTINGS: AppSettings = {
  colorScheme: 'auto',
  mapTheme: 'app',
  shortDistance: 250,
};

/** Why the settings could not be saved. */
export type SettingsStorageError = { readonly kind: 'storageUnavailable' };

/**
 * Where the settings are kept between visits. It is a port (AGENTS.md §4): the app uses the
 * browser's localStorage; tests use a fake.
 */
export interface SettingsStorage {
  /**
   * Reads the saved settings. Never fails: settings that are missing, unreadable or from an
   * unknown version are replaced by their defaults.
   */
  load(): AppSettings;
  /** Saves the settings. */
  save(settings: AppSettings): Result<void, SettingsStorageError>;
}
