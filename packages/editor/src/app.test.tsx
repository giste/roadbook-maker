// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { App } from './app';

describe('App', () => {
  it('shows the app name as the main heading', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Roadbook Maker' })).toBeInTheDocument();
  });
});
