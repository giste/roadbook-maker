// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { RoadRef } from '@roadbook-maker/tulip-editor';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../test/render';
import { TulipControls } from './tulip-controls';

/** Renders the controls, and returns their callback. */
function renderControls(
  tulipEditable: boolean,
  selectedRoad: RoadRef | null,
  locale: 'en' | 'es' = 'en',
) {
  const onRemoveRoad = vi.fn();
  renderWithProviders(
    <TulipControls
      tulipEditable={tulipEditable}
      selectedRoad={selectedRoad}
      onRemoveRoad={onRemoveRoad}
    />,
    { locale },
  );
  return { onRemoveRoad };
}

describe('TulipControls', () => {
  it('removes the selected road when it is one of the other roads', () => {
    const { onRemoveRoad } = renderControls(true, { kind: 'road', index: 0 });
    const remove = screen.getByRole('button', { name: 'Remove road' });

    fireEvent.click(remove);

    expect(remove).not.toHaveAttribute('aria-disabled');
    expect(onRemoveRoad).toHaveBeenCalledOnce();
  });

  it.each<{ name: string; road: RoadRef | null }>([
    { name: 'the way out', road: { kind: 'roadOut' } },
    { name: 'no road', road: null },
  ])('cannot remove $name', ({ road }) => {
    const { onRemoveRoad } = renderControls(true, road);
    const remove = screen.getByRole('button', { name: 'Remove road' });

    fireEvent.click(remove);

    expect(remove).toHaveAttribute('aria-disabled', 'true');
    expect(onRemoveRoad).not.toHaveBeenCalled();
  });

  it('says why a road cannot be removed in its tooltip', async () => {
    renderControls(true, { kind: 'roadOut' });

    fireEvent.focus(screen.getByRole('button', { name: 'Remove road' }));

    expect(
      await screen.findByText(
        'Select one of the other roads: the way in and the way out cannot be removed.',
      ),
    ).toBeInTheDocument();
  });

  it('asks for a waypoint first when no tulip can be edited', async () => {
    const { onRemoveRoad } = renderControls(false, { kind: 'road', index: 0 });
    const remove = screen.getByRole('button', { name: 'Remove road' });

    fireEvent.click(remove);
    fireEvent.focus(remove);

    expect(onRemoveRoad).not.toHaveBeenCalled();
    expect(await screen.findByText('Select a waypoint first.')).toBeInTheDocument();
  });

  it('speaks Spanish', () => {
    renderControls(true, { kind: 'road', index: 0 }, 'es');

    expect(screen.getByRole('button', { name: 'Quitar camino' })).toBeInTheDocument();
  });
});
