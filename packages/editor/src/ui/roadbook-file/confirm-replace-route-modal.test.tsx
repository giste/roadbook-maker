// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../test/render';
import { ConfirmReplaceRouteModal } from './confirm-replace-route-modal';

/** Renders the dialog, open unless `opened` is false, with fake callbacks. */
function renderModal(opened = true, locale: 'en' | 'es' = 'en') {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  renderWithProviders(
    <ConfirmReplaceRouteModal opened={opened} onConfirm={onConfirm} onCancel={onCancel} />,
    { locale },
  );
  return { onConfirm, onCancel };
}

describe('ConfirmReplaceRouteModal', () => {
  it('says what will be lost', () => {
    renderModal();

    expect(screen.getByRole('dialog', { name: 'Open another roadbook?' })).toHaveTextContent(
      'The route you are drawing will be replaced. Save it first if you want to keep it.',
    );
  });

  it('speaks the app language', () => {
    renderModal(true, 'es');

    expect(screen.getByRole('dialog', { name: '¿Abrir otro roadbook?' })).toBeInTheDocument();
  });

  it('confirms with Open, filled in the error role', () => {
    const { onConfirm, onCancel } = renderModal();
    const open = screen.getByRole('button', { name: 'Open' });

    fireEvent.click(open);

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onCancel).not.toHaveBeenCalled();
    // jsdom's computed styles have no custom properties, so they are read from the element.
    expect(open.style.getPropertyValue('--button-bg')).toBe('var(--beer-error)');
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
