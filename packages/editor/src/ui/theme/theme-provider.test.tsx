// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { useMantineTheme } from '@mantine/core';
import { act, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import type { AppSettings } from '../../ports/settings-storage';
import { createSettingsStore } from '../../state/settings-store';
import { SettingsStoreProvider } from '../../state/settings-store-context';
import { FakeSettingsStorage } from '../../test/fake-settings-storage';
import { ThemeProvider } from './theme-provider';

/** Shows the primary color of the theme it receives. */
function PrimaryColor() {
  return <p>{useMantineTheme().primaryColor}</p>;
}

/** Renders `children` in a ThemeProvider, with a settings store of the given saved settings. */
function renderTheme(children: ReactNode, saved: Partial<AppSettings> = {}) {
  const store = createSettingsStore(new FakeSettingsStorage(saved));
  render(
    <SettingsStoreProvider store={store}>
      <ThemeProvider>{children}</ThemeProvider>
    </SettingsStoreProvider>,
  );
  return store;
}

/** The color scheme Mantine applied to the page. */
function appliedScheme() {
  return document.documentElement.getAttribute('data-mantine-color-scheme');
}

describe('ThemeProvider', () => {
  it('gives its children the beer theme', () => {
    renderTheme(<PrimaryColor />);
    expect(screen.getByText('primary')).toBeInTheDocument();
  });

  it('applies the colour scheme of the settings', () => {
    renderTheme(<PrimaryColor />, { colorScheme: 'dark' });
    expect(appliedScheme()).toBe('dark');
  });

  it('follows a change of the colour scheme in the settings', () => {
    const store = renderTheme(<PrimaryColor />, { colorScheme: 'dark' });

    act(() => {
      store.getState().setSetting('colorScheme', 'light');
    });

    expect(appliedScheme()).toBe('light');
  });
});
