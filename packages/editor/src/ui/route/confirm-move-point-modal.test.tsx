// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../test/render';
import { ConfirmMovePointModal } from './confirm-move-point-modal';

/** Renders the dialog, open unless `opened` is false, with fake callbacks. */
function renderModal(opened = true, locale: 'en' | 'es' = 'en') {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  renderWithProviders(
    <ConfirmMovePointModal opened={opened} onConfirm={onConfirm} onCancel={onCancel} />,
    { locale },
  );
  return { onConfirm, onCancel };
}

describe('ConfirmMovePointModal', () => {
  it('says that the changes made by hand will be lost', () => {
    renderModal();

    expect(screen.getByRole('dialog', { name: 'Calculate the route again?' })).toHaveTextContent(
      'You changed the route next to this point by hand. Moving it calculates that route again and discards those changes.',
    );
  });

  it('speaks the app language', () => {
    renderModal(true, 'es');

    expect(screen.getByRole('dialog', { name: '¿Calcular la ruta de nuevo?' })).toBeInTheDocument();
  });

  it('confirms', () => {
    const { onConfirm, onCancel } = renderModal();

    fireEvent.click(screen.getByRole('button', { name: 'Move' }));

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('cancels', () => {
    const { onConfirm, onCancel } = renderModal();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows nothing when closed', () => {
    renderModal(false);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
