// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Result } from '@roadbook-maker/core';

/**
 * The colour schemes the user can choose: always light, always dark, or `auto` to follow
 * the system setting. The same values as Mantine's color schemes.
 */
export const COLOR_SCHEME_SETTINGS = ['light', 'dark', 'auto'] as const;

/** One of {@link COLOR_SCHEME_SETTINGS}. */
export type ColorSchemeSetting = (typeof COLOR_SCHEME_SETTINGS)[number];

/**
 * The map themes the user can choose: always light, always dark, or `app` to follow the
 * app's colour scheme, as it is shown (light or dark).
 */
export const MAP_THEME_SETTINGS = ['light', 'dark', 'app'] as const;

/** One of {@link MAP_THEME_SETTINGS}. */
export type MapThemeSetting = (typeof MAP_THEME_SETTINGS)[number];

/** The user's settings (AGENTS.md §7.2). Each one has a default in {@link DEFAULT_SETTINGS}. */
export interface AppSettings {
  /** The app's colour scheme. */
  readonly colorScheme: ColorSchemeSetting;
  /** Whether the map is drawn light or dark. */
  readonly mapTheme: MapThemeSetting;
}

/** The settings the app uses until the user changes them. */
export const DEFAULT_SETTINGS: AppSettings = {
  colorScheme: 'auto',
  mapTheme: 'app',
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
