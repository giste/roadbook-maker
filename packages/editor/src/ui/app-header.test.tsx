// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../test/render';
import { AppHeader } from './app-header';

describe('AppHeader', () => {
  it('shows the app name as the main heading', () => {
    renderWithProviders(<AppHeader onOpened={vi.fn()} onOpenFailed={vi.fn()} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Roadbook Maker' })).toBeInTheDocument();
  });

  it('has the file and settings buttons', () => {
    renderWithProviders(<AppHeader onOpened={vi.fn()} onOpenFailed={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Open roadbook' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save roadbook' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open settings' })).toBeInTheDocument();
  });
});
