// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { err, ok, type Result } from '@roadbook-maker/core';

import {
  type AppSettings,
  DEFAULT_SETTINGS,
  type SettingsStorage,
  type SettingsStorageError,
} from '../ports/settings-storage';

/**
 * A {@link SettingsStorage} kept in memory, for tests. It can be made to fail as when the
 * browser blocks storage.
 */
export class FakeSettingsStorage implements SettingsStorage {
  /** The saved settings. */
  settings: AppSettings;
  /** When `true`, `save` fails with `storageUnavailable` and changes nothing. */
  blocked = false;

  /** @param settings - The settings that are already saved when the test starts. */
  constructor(settings: Partial<AppSettings> = {}) {
    this.settings = { ...DEFAULT_SETTINGS, ...settings };
  }

  load(): AppSettings {
    return this.settings;
  }

  save(settings: AppSettings): Result<void, SettingsStorageError> {
    if (this.blocked) return err({ kind: 'storageUnavailable' });
    this.settings = settings;
    return ok(undefined);
  }
}
