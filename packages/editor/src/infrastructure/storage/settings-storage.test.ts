// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { DEFAULT_SETTINGS } from '../../ports/settings-storage';
import {
  type GetSettingsStorage,
  loadSettings,
  parseStoredSettings,
  saveSettings,
  SETTINGS_STORAGE_KEY,
  type SettingsEntryStorage,
} from './settings-storage';

/** A storage kept in memory, like the browser's. */
function memoryStorage(entries: Record<string, string> = {}): Map<string, string> {
  return new Map(Object.entries(entries));
}

/** Gives the in-memory storage as a `GetSettingsStorage`. */
function getMemoryStorage(items: Map<string, string>): GetSettingsStorage {
  const storage: SettingsEntryStorage = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
  };
  return () => storage;
}

/** A `GetSettingsStorage` that throws on access, as `localStorage` does when blocked. */
const throwingGetStorage: GetSettingsStorage = () => {
  throw new Error('SecurityError');
};

describe('SETTINGS_STORAGE_KEY', () => {
  it('names the entry', () => {
    // Saved settings depend on this name: changing it would lose them.
    expect(SETTINGS_STORAGE_KEY).toBe('roadbook-maker.settings');
  });
});

describe('parseStoredSettings', () => {
  it('reads valid settings', () => {
    expect(
      parseStoredSettings(
        '{"version":1,"colorScheme":"dark","mapTheme":"light","shortDistance":400}',
      ),
    ).toEqual({ colorScheme: 'dark', mapTheme: 'light', shortDistance: 400 });
  });

  // `it.each` runs the same test once for each row of the table.
  it.each([
    ['no entry', null],
    ['text that is not JSON', '{not json'],
    ['JSON that is not an object', '"dark"'],
    ['JSON null', 'null'],
    ['no version', '{"colorScheme":"dark"}'],
    ['an unknown version', '{"version":2,"colorScheme":"dark"}'],
  ])('gives the defaults for %s', (_case, text) => {
    expect(parseStoredSettings(text)).toEqual(DEFAULT_SETTINGS);
  });

  it.each([
    ['missing', '{"version":1}'],
    ['unknown', '{"version":1,"colorScheme":"purple"}'],
    ['of the wrong type', '{"version":1,"colorScheme":3}'],
  ])('gives the default colour scheme when it is %s', (_case, text) => {
    expect(parseStoredSettings(text).colorScheme).toBe(DEFAULT_SETTINGS.colorScheme);
  });

  it.each([
    ['missing', '{"version":1,"colorScheme":"dark"}'],
    ['unknown', '{"version":1,"colorScheme":"dark","mapTheme":"auto"}'],
  ])('gives the default map theme when it is %s, and keeps the colour scheme', (_case, text) => {
    expect(parseStoredSettings(text)).toEqual({
      ...DEFAULT_SETTINGS,
      colorScheme: 'dark',
    });
  });

  it.each([
    ['missing', '{"version":1}'],
    ['not a step of 50 m', '{"version":1,"shortDistance":275}'],
    ['too short', '{"version":1,"shortDistance":50}'],
    ['too long', '{"version":1,"shortDistance":550}'],
    ['text', '{"version":1,"shortDistance":"250"}'],
  ])('gives the default short distance when it is %s', (_case, text) => {
    expect(parseStoredSettings(text).shortDistance).toBe(DEFAULT_SETTINGS.shortDistance);
  });
});

describe('loadSettings', () => {
  it('reads the settings from the storage', () => {
    const items = memoryStorage({
      [SETTINGS_STORAGE_KEY]: '{"version":1,"colorScheme":"light"}',
    });
    expect(loadSettings(getMemoryStorage(items))).toEqual({
      ...DEFAULT_SETTINGS,
      colorScheme: 'light',
    });
  });

  it('gives the defaults when the storage cannot be read', () => {
    expect(loadSettings(throwingGetStorage)).toEqual(DEFAULT_SETTINGS);
  });
});

describe('saveSettings', () => {
  it('saves the settings with their version, and they load back', () => {
    const items = memoryStorage();
    const getStorage = getMemoryStorage(items);

    const settings = { colorScheme: 'dark', mapTheme: 'light', shortDistance: 500 } as const;

    expect(saveSettings(settings, getStorage).ok).toBe(true);
    expect(JSON.parse(items.get(SETTINGS_STORAGE_KEY) ?? '')).toEqual({ version: 1, ...settings });
    expect(loadSettings(getStorage)).toEqual(settings);
  });

  it('fails with storageUnavailable when the storage is blocked', () => {
    expect(saveSettings(DEFAULT_SETTINGS, throwingGetStorage)).toEqual({
      ok: false,
      error: { kind: 'storageUnavailable' },
    });
  });
});
