// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../test/render';
import { OpenRoadbookAlert } from './open-roadbook-alert';
import type { OpenRoadbookError } from './roadbook-file-actions';

describe('OpenRoadbookAlert', () => {
  it('shows nothing without an error', () => {
    renderWithProviders(<OpenRoadbookAlert error={null} onClose={vi.fn()} />);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each<[OpenRoadbookError, string]>([
    [{ kind: 'unreadable' }, 'The file could not be read.'],
    [{ kind: 'invalidJson' }, 'This file is not a roadbook, or it is damaged.'],
    [{ kind: 'invalidFormat' }, 'This file is not a roadbook, or it is damaged.'],
    [{ kind: 'inconsistentRoute' }, 'the parts of its route do not fit together'],
    [{ kind: 'unsupportedVersion', version: 3 }, 'a newer version of the app (format version 3)'],
  ])('explains %o as an error', (error, text) => {
    renderWithProviders(<OpenRoadbookAlert error={error} onClose={vi.fn()} />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('The roadbook could not be opened');
    expect(alert).toHaveTextContent(text);
  });

  it('speaks the app language', () => {
    renderWithProviders(<OpenRoadbookAlert error={{ kind: 'invalidJson' }} onClose={vi.fn()} />, {
      locale: 'es',
    });

    expect(screen.getByRole('alert')).toHaveTextContent('Este archivo no es un roadbook');
  });

  it('asks to close', () => {
    const onClose = vi.fn();
    renderWithProviders(<OpenRoadbookAlert error={{ kind: 'unreadable' }} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledOnce();
  });
});
