// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { App } from './app';
import { FakeMapLibreMap } from './test/fake-maplibre';
import { DEFAULT_BASE_MAP } from './ui/map/base-maps';

describe('App', () => {
  it('shows the app name as the main heading', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Roadbook Maker' })).toBeInTheDocument();
  });

  it('shows a map with the default base map', () => {
    render(<App />);

    expect(screen.getByTestId('map-view')).toBeInTheDocument();
    expect(FakeMapLibreMap.instances[0]?.options.style).toBe(DEFAULT_BASE_MAP.styleUrl);
  });
});
