// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { useMantineTheme } from '@mantine/core';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ThemeProvider } from './theme-provider';

/** Shows the primary color of the theme it receives. */
function PrimaryColor() {
  return <p>{useMantineTheme().primaryColor}</p>;
}

describe('ThemeProvider', () => {
  it('gives its children the beer theme', () => {
    render(
      <ThemeProvider>
        <PrimaryColor />
      </ThemeProvider>,
    );

    expect(screen.getByText('primary')).toBeInTheDocument();
  });
});
