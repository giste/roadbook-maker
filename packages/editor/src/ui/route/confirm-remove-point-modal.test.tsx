// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../test/render';
import type { PointRemovalLosses } from '@roadbook-maker/core';

import { ConfirmRemovePointModal } from './confirm-remove-point-modal';

/**
 * Renders the dialog, open unless `opened` is false, for a point whose waypoint would be lost
 * unless `losses` says otherwise, with fake callbacks.
 */
function renderModal(opened = true, losses: PointRemovalLosses = { waypoint: true, edits: false }) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  renderWithProviders(
    <ConfirmRemovePointModal
      opened={opened}
      losses={losses}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  );
  return { onConfirm, onCancel };
}

describe('ConfirmRemovePointModal', () => {
  it('says that the waypoint will be lost', () => {
    renderModal();

    expect(screen.getByRole('dialog', { name: 'Remove this waypoint?' })).toHaveTextContent(
      'This point is a waypoint. Removing it also removes its waypoint.',
    );
  });

  it('says that the changes made by hand will be lost', () => {
    renderModal(true, { waypoint: false, edits: true });

    expect(screen.getByRole('dialog', { name: 'Remove this point?' })).toHaveTextContent(
      'You changed the route next to this point by hand. Removing it discards those changes.',
    );
  });

  it('says that both will be lost', () => {
    renderModal(true, { waypoint: true, edits: true });

    expect(screen.getByRole('dialog', { name: 'Remove this waypoint?' })).toHaveTextContent(
      'removes its waypoint and discards those changes',
    );
  });

  it('confirms', () => {
    const { onConfirm, onCancel } = renderModal();

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('shows Remove filled in the error role, the main action of the dialog', () => {
    renderModal();

    const remove = screen.getByRole('button', { name: 'Remove' });

    // The colors that beerVariantColorResolver gives to a filled button of the error role.
    // jsdom's computed styles have no custom properties, so they are read from the element.
    expect(remove.style.getPropertyValue('--button-bg')).toBe('var(--beer-error)');
    expect(remove.style.getPropertyValue('--button-color')).toBe('var(--beer-on-error)');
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
