// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createSettingsStore } from '../../state/settings-store';
import { FakeSettingsStorage } from '../../test/fake-settings-storage';
import { renderWithProviders } from '../../test/render';
import { ColorSchemeControl } from './color-scheme-control';

describe('ColorSchemeControl', () => {
  it('shows the three schemes, with the one of the settings chosen', () => {
    const settingsStore = createSettingsStore(new FakeSettingsStorage({ colorScheme: 'dark' }));
    renderWithProviders(<ColorSchemeControl />, { settingsStore });

    const group = screen.getByRole('radiogroup', { name: 'App theme' });
    expect(group).toHaveAccessibleDescription('Light, dark, or the same as your system.');
    expect(screen.getByRole('radio', { name: 'Light' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Same as the system' })).not.toBeChecked();
  });

  it('changes and saves the scheme when an option is chosen', () => {
    const storage = new FakeSettingsStorage();
    const settingsStore = createSettingsStore(storage);
    renderWithProviders(<ColorSchemeControl />, { settingsStore });

    fireEvent.click(screen.getByRole('radio', { name: 'Light' }));

    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
    expect(settingsStore.getState().settings.colorScheme).toBe('light');
    expect(storage.settings.colorScheme).toBe('light');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('warns when the scheme cannot be saved, and still applies it', () => {
    const storage = new FakeSettingsStorage();
    storage.blocked = true;
    const settingsStore = createSettingsStore(storage);
    renderWithProviders(<ColorSchemeControl />, { settingsStore });

    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));

    expect(settingsStore.getState().settings.colorScheme).toBe('dark');
    expect(screen.getByRole('status')).toHaveTextContent('will not be remembered');
  });

  it('names the schemes in Spanish', () => {
    renderWithProviders(<ColorSchemeControl />, { locale: 'es' });

    expect(screen.getByRole('radiogroup', { name: 'Tema de la aplicación' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Como el sistema' })).toBeChecked();
  });
});
