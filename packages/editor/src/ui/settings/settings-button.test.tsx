// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../../test/render';
import { SettingsButton } from './settings-button';

describe('SettingsButton', () => {
  it('starts with the settings closed', () => {
    renderWithProviders(<SettingsButton />);

    expect(screen.getByRole('button', { name: 'Open settings' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens the settings, with the themes and the credentials of each provider', async () => {
    renderWithProviders(<SettingsButton />);

    fireEvent.click(screen.getByRole('button', { name: 'Open settings' }));

    expect(await screen.findByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
    const appearance = screen.getByRole('region', { name: 'Appearance' });
    expect(within(appearance).getByRole('radiogroup', { name: 'App theme' })).toBeInTheDocument();
    expect(within(appearance).getByRole('radiogroup', { name: 'Map theme' })).toBeInTheDocument();
    const routing = screen.getByRole('region', { name: 'Routing' });
    expect(within(routing).getByLabelText('OpenRouteService API key')).toBeInTheDocument();
  });

  it('closes the settings with the close button', async () => {
    renderWithProviders(<SettingsButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Open settings' }));
    await screen.findByRole('dialog');

    fireEvent.click(screen.getByRole('button', { name: 'Close settings' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('shows its texts in Spanish', async () => {
    renderWithProviders(<SettingsButton />, { locale: 'es' });

    fireEvent.click(screen.getByRole('button', { name: 'Abrir los ajustes' }));

    expect(await screen.findByRole('dialog', { name: 'Ajustes' })).toBeInTheDocument();
  });
});
