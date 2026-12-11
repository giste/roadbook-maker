// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../../test/render';
import { SettingsSection } from './settings-section';

describe('SettingsSection', () => {
  it('shows its settings in a region named by its heading', () => {
    renderWithProviders(
      <SettingsSection title="Appearance">
        <p>A setting</p>
      </SettingsSection>,
    );

    const section = screen.getByRole('region', { name: 'Appearance' });
    expect(section).toHaveTextContent('A setting');
    expect(screen.getByRole('heading', { level: 3, name: 'Appearance' })).toBeInTheDocument();
  });
});
