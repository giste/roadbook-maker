// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { fireEvent, screen } from '@testing-library/react';
import { IconTrash } from '@tabler/icons-react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../test/render';
import { IconAction } from './icon-action';

describe('IconAction', () => {
  it('is a button named by its label, which does its action', () => {
    const onClick = vi.fn();
    renderWithProviders(<IconAction label="Remove point" icon={IconTrash} onClick={onClick} />);

    fireEvent.click(screen.getByRole('button', { name: 'Remove point' }));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it('shows its label in a tooltip on focus', async () => {
    renderWithProviders(<IconAction label="Remove point" icon={IconTrash} onClick={vi.fn()} />);

    fireEvent.focus(screen.getByRole('button', { name: 'Remove point' }));

    expect(await screen.findByRole('tooltip')).toHaveTextContent('Remove point');
  });

  it('is light unless another variant is given', () => {
    renderWithProviders(
      <>
        <IconAction label="Light" icon={IconTrash} onClick={vi.fn()} />
        <IconAction label="Subtle" icon={IconTrash} variant="subtle" onClick={vi.fn()} />
      </>,
    );

    expect(screen.getByRole('button', { name: 'Light' })).toHaveAttribute('data-variant', 'light');
    expect(screen.getByRole('button', { name: 'Subtle' })).toHaveAttribute(
      'data-variant',
      'subtle',
    );
  });

  describe('with a reason it is disabled', () => {
    function renderDisabled(onClick = vi.fn()) {
      renderWithProviders(
        <IconAction
          label="Remove waypoint"
          icon={IconTrash}
          onClick={onClick}
          disabledReason="The ends of the route are always waypoints"
        />,
      );
      return screen.getByRole('button', { name: 'Remove waypoint' });
    }

    it('says so to screen readers, and does nothing when clicked', () => {
      const onClick = vi.fn();
      const button = renderDisabled(onClick);

      fireEvent.click(button);

      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(onClick).not.toHaveBeenCalled();
    });

    it('stays focusable, and its tooltip gives the reason as its description', async () => {
      const button = renderDisabled();

      fireEvent.focus(button);

      expect(button).not.toBeDisabled();
      expect(await screen.findByRole('tooltip')).toHaveTextContent(
        'The ends of the route are always waypoints',
      );
      expect(button).toHaveAccessibleDescription('The ends of the route are always waypoints');
    });
  });
});
