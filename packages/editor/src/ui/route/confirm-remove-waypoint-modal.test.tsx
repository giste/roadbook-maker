// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../test/render';
import { ConfirmRemoveWaypointModal } from './confirm-remove-waypoint-modal';

/** Renders the dialog, open unless `opened` is false, with fake callbacks. */
function renderModal(opened = true) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  renderWithProviders(
    <ConfirmRemoveWaypointModal opened={opened} onConfirm={onConfirm} onCancel={onCancel} />,
  );
  return { onConfirm, onCancel };
}

describe('ConfirmRemoveWaypointModal', () => {
  it('says what will be lost', () => {
    renderModal();

    expect(screen.getByRole('dialog', { name: 'Remove this waypoint?' })).toHaveTextContent(
      'This control point is a waypoint. Removing it also removes its waypoint.',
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
