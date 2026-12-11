// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { MantineProvider } from '@mantine/core';
import { type ReactNode, useMemo } from 'react';

import { useSettingsStoreApi } from '../../state/settings-store-context';
import { beerCssVariablesResolver, beerTheme } from './mantine-theme';
import { settingsColorSchemeManager } from './settings-color-scheme-manager';

/**
 * Gives Mantine components the beer theme, in the color scheme of the settings: light, dark,
 * or following the system (AGENTS.md §7.1). Needs a `SettingsStoreProvider` above it. Used by
 * `src/main.tsx` and by `renderWithProviders` in tests.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const settingsStore = useSettingsStoreApi();
  // One manager per store: Mantine subscribes to it again whenever it changes.
  const colorSchemeManager = useMemo(
    () => settingsColorSchemeManager(settingsStore),
    [settingsStore],
  );

  return (
    <MantineProvider
      theme={beerTheme}
      cssVariablesResolver={beerCssVariablesResolver}
      colorSchemeManager={colorSchemeManager}
    >
      {children}
    </MantineProvider>
  );
}
