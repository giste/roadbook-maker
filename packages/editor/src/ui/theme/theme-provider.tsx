// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { MantineProvider } from '@mantine/core';
import type { ReactNode } from 'react';

import { beerCssVariablesResolver, beerTheme } from './mantine-theme';

/**
 * Gives Mantine components the beer theme. The color scheme follows the system setting
 * (AGENTS.md §7.1). Used by `src/main.tsx` and by `renderWithProviders` in tests.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <MantineProvider
      theme={beerTheme}
      cssVariablesResolver={beerCssVariablesResolver}
      defaultColorScheme="auto"
    >
      {children}
    </MantineProvider>
  );
}
