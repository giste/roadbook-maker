// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { act, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { AppSettings } from '../../ports/settings-storage';
import { createSettingsStore } from '../../state/settings-store';
import { FakeSettingsStorage } from '../../test/fake-settings-storage';
import { renderWithProviders } from '../../test/render';
import { useMapColorScheme } from './use-map-color-scheme';

/** Shows the map's colour scheme. */
function MapScheme() {
  return <p>Map: {useMapColorScheme()}</p>;
}

/** Renders {@link MapScheme} with the given saved settings, and returns the settings store. */
function renderMapScheme(saved: Partial<AppSettings>) {
  const settingsStore = createSettingsStore(new FakeSettingsStorage(saved));
  renderWithProviders(<MapScheme />, { settingsStore });
  return settingsStore;
}

describe('useMapColorScheme', () => {
  it.each([
    ['light', 'dark'],
    ['dark', 'light'],
  ] as const)('is %s when the map theme is %s, whatever the app', (mapTheme, colorScheme) => {
    renderMapScheme({ mapTheme, colorScheme });
    expect(screen.getByText(`Map: ${mapTheme}`)).toBeInTheDocument();
  });

  it('follows the app when the map theme is app', () => {
    renderMapScheme({ mapTheme: 'app', colorScheme: 'dark' });
    expect(screen.getByText('Map: dark')).toBeInTheDocument();
  });

  it("follows the system's scheme when both follow it", () => {
    // In tests no media query matches, so the system's scheme is light.
    renderMapScheme({ mapTheme: 'app', colorScheme: 'auto' });
    expect(screen.getByText('Map: light')).toBeInTheDocument();
  });

  it('changes when the app scheme changes', () => {
    const store = renderMapScheme({ mapTheme: 'app', colorScheme: 'light' });

    act(() => {
      store.getState().setSetting('colorScheme', 'dark');
    });

    expect(screen.getByText('Map: dark')).toBeInTheDocument();
  });

  it('changes when the map theme changes', () => {
    const store = renderMapScheme({ mapTheme: 'light', colorScheme: 'light' });

    act(() => {
      store.getState().setSetting('mapTheme', 'dark');
    });

    expect(screen.getByText('Map: dark')).toBeInTheDocument();
  });
});
