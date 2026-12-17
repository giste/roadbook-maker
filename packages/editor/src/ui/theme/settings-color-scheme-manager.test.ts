// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it, vi } from 'vitest';

import { createSettingsStore } from '../../state/settings-store';
import { FakeSettingsStorage } from '../../test/fake-settings-storage';
import { settingsColorSchemeManager } from './settings-color-scheme-manager';

/** A manager on a new settings store whose saved colour scheme is `dark`. */
function newManager() {
  const store = createSettingsStore(new FakeSettingsStorage({ colorScheme: 'dark' }));
  return { store, manager: settingsColorSchemeManager(store) };
}

describe('settingsColorSchemeManager', () => {
  it('gives the colour scheme of the store, not the default', () => {
    const { manager } = newManager();
    expect(manager.get('auto')).toBe('dark');
  });

  it('saves a scheme set by Mantine in the store', () => {
    const { store, manager } = newManager();
    manager.set('light');
    expect(store.getState().settings.colorScheme).toBe('light');
  });

  it('clears the scheme back to its default', () => {
    const { store, manager } = newManager();
    manager.clear();
    expect(store.getState().settings.colorScheme).toBe('auto');
  });

  it('tells the subscriber when the scheme changes in the store', () => {
    const { store, manager } = newManager();
    // `vi.fn()` makes a function that records how it was called.
    const onUpdate = vi.fn();
    manager.subscribe(onUpdate);

    store.getState().setSetting('colorScheme', 'light');

    expect(onUpdate).toHaveBeenCalledExactlyOnceWith('light');
  });

  it('does not tell the subscriber when the scheme stays the same', () => {
    const { store, manager } = newManager();
    const onUpdate = vi.fn();
    manager.subscribe(onUpdate);

    store.getState().setSetting('colorScheme', 'dark');

    expect(onUpdate).not.toHaveBeenCalled();
  });

  it('stops telling the subscriber after unsubscribe', () => {
    const { store, manager } = newManager();
    const onUpdate = vi.fn();
    manager.subscribe(onUpdate);
    manager.unsubscribe();

    store.getState().setSetting('colorScheme', 'light');

    expect(onUpdate).not.toHaveBeenCalled();
  });
});
