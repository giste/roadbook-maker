// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { DEFAULT_SETTINGS } from '../ports/settings-storage';
import { FakeSettingsStorage } from '../test/fake-settings-storage';
import { createSettingsStore } from './settings-store';

describe('createSettingsStore', () => {
  it('starts with the defaults when nothing was saved', () => {
    const store = createSettingsStore(new FakeSettingsStorage());
    expect(store.getState().settings).toEqual(DEFAULT_SETTINGS);
  });

  it('starts with the saved settings', () => {
    const store = createSettingsStore(new FakeSettingsStorage({ colorScheme: 'dark' }));
    expect(store.getState().settings.colorScheme).toBe('dark');
  });
});

describe('setSetting', () => {
  it('changes a setting and saves it', () => {
    const storage = new FakeSettingsStorage();
    const store = createSettingsStore(storage);

    const result = store.getState().setSetting('colorScheme', 'light');

    expect(result.ok).toBe(true);
    expect(store.getState().settings.colorScheme).toBe('light');
    expect(storage.settings.colorScheme).toBe('light');
  });

  it('changes a setting even when saving fails, and tells why', () => {
    const storage = new FakeSettingsStorage();
    storage.blocked = true;
    const store = createSettingsStore(storage);

    const result = store.getState().setSetting('colorScheme', 'dark');

    expect(result).toEqual({ ok: false, error: { kind: 'storageUnavailable' } });
    expect(store.getState().settings.colorScheme).toBe('dark');
    expect(storage.settings).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps the other settings', () => {
    const storage = new FakeSettingsStorage({ colorScheme: 'dark' });
    const store = createSettingsStore(storage);

    const result = store.getState().setSetting('mapTheme', 'light');

    expect(result.ok).toBe(true);
    const expected = { ...DEFAULT_SETTINGS, colorScheme: 'dark', mapTheme: 'light' };
    expect(store.getState().settings).toEqual(expected);
    expect(storage.settings).toEqual(expected);
  });

  it('changes the map theme even when saving fails', () => {
    const storage = new FakeSettingsStorage();
    storage.blocked = true;
    const store = createSettingsStore(storage);

    const result = store.getState().setSetting('mapTheme', 'dark');

    expect(result).toEqual({ ok: false, error: { kind: 'storageUnavailable' } });
    expect(store.getState().settings.mapTheme).toBe('dark');
  });
});
