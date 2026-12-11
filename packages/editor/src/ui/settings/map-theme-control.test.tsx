// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createSettingsStore } from '../../state/settings-store';
import { FakeSettingsStorage } from '../../test/fake-settings-storage';
import { renderWithProviders } from '../../test/render';
import { MapThemeControl } from './map-theme-control';

describe('MapThemeControl', () => {
  it('shows the three map themes, with the one of the settings chosen', () => {
    const settingsStore = createSettingsStore(new FakeSettingsStorage({ mapTheme: 'dark' }));
    renderWithProviders(<MapThemeControl />, { settingsStore });

    const group = screen.getByRole('radiogroup', { name: 'Map theme' });
    expect(group).toHaveAccessibleDescription('Light, dark, or the same as the app.');
    expect(screen.getByRole('radio', { name: 'Light' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Same as the app' })).not.toBeChecked();
  });

  it('changes and saves the map theme when an option is chosen', () => {
    const storage = new FakeSettingsStorage();
    const settingsStore = createSettingsStore(storage);
    renderWithProviders(<MapThemeControl />, { settingsStore });

    fireEvent.click(screen.getByRole('radio', { name: 'Light' }));

    expect(settingsStore.getState().settings.mapTheme).toBe('light');
    expect(storage.settings.mapTheme).toBe('light');
  });

  it('warns when the map theme cannot be saved', () => {
    const storage = new FakeSettingsStorage();
    storage.blocked = true;
    renderWithProviders(<MapThemeControl />, { settingsStore: createSettingsStore(storage) });

    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));

    expect(screen.getByRole('status')).toHaveTextContent('map theme will not be remembered');
  });

  it('names the map themes in Spanish', () => {
    renderWithProviders(<MapThemeControl />, { locale: 'es' });

    expect(screen.getByRole('radiogroup', { name: 'Tema del mapa' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Igual que la aplicación' })).toBeChecked();
  });
});
