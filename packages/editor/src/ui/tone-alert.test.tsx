// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../test/render';
import { TONE_COLOR, ToneAlert } from './tone-alert';

describe('ToneAlert', () => {
  it('reads an error out at once', () => {
    renderWithProviders(<ToneAlert tone="error">Broken</ToneAlert>);

    expect(screen.getByRole('alert')).toHaveTextContent('Broken');
  });

  it.each(['success', 'warning'] as const)('reads a %s out politely', (tone) => {
    renderWithProviders(<ToneAlert tone={tone}>Note</ToneAlert>);

    expect(screen.getByRole('status')).toHaveTextContent('Note');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('passes the other props to the alert', () => {
    renderWithProviders(
      <ToneAlert tone="warning" title="Heads up">
        Note
      </ToneAlert>,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Heads up');
  });

  it('uses the theme role of each tone', () => {
    expect(TONE_COLOR).toEqual({ success: 'tertiary', warning: 'secondary', error: 'error' });
  });
});
