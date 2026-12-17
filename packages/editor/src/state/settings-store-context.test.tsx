// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { act, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FakeSettingsStorage } from '../test/fake-settings-storage';
import { createSettingsStore } from './settings-store';
import { SettingsStoreProvider, useSettingsStore } from './settings-store-context';

/** Shows the colour scheme of the store. */
function ColorSchemeText() {
  const colorScheme = useSettingsStore((state) => state.settings.colorScheme);
  return <p>Scheme: {colorScheme}</p>;
}

describe('useSettingsStore', () => {
  it('reads the store of the provider, and renders again when it changes', () => {
    const store = createSettingsStore(new FakeSettingsStorage());
    render(
      <SettingsStoreProvider store={store}>
        <ColorSchemeText />
      </SettingsStoreProvider>,
    );
    expect(screen.getByText('Scheme: auto')).toBeInTheDocument();

    act(() => {
      store.getState().setSetting('colorScheme', 'dark');
    });

    expect(screen.getByText('Scheme: dark')).toBeInTheDocument();
  });

  it('throws when there is no SettingsStoreProvider', () => {
    expect(() => renderHook(() => useSettingsStore((state) => state.settings))).toThrow(
      'useSettingsStoreApi() must be used inside <SettingsStoreProvider>',
    );
  });
});
