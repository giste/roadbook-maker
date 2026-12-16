// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../test/render';
import { ConfirmModal } from './confirm-modal';

/** Renders the dialog, open unless `opened` is false, with fake callbacks. */
function renderModal(opened = true) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  renderWithProviders(
    <ConfirmModal
      opened={opened}
      title="Delete it?"
      message="It cannot be undone."
      confirmLabel="Delete"
      cancelLabel="Keep"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  );
  return { onConfirm, onCancel };
}

describe('ConfirmModal', () => {
  it('shows its title and message', () => {
    renderModal();

    expect(screen.getByRole('dialog', { name: 'Delete it?' })).toHaveTextContent(
      'It cannot be undone.',
    );
  });

  it('confirms', () => {
    const { onConfirm, onCancel } = renderModal();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('cancels', () => {
    const { onConfirm, onCancel } = renderModal();

    fireEvent.click(screen.getByRole('button', { name: 'Keep' }));

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows nothing when closed', () => {
    renderModal(false);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
