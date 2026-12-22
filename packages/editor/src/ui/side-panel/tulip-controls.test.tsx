// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { RoadRef, RoadType } from '@roadbook-maker/core';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../test/render';
import { TulipControls } from './tulip-controls';

/** Renders the controls, and returns their callbacks. */
function renderControls(
  tulipEditable: boolean,
  selectedRoad: RoadRef | null,
  locale: 'en' | 'es' = 'en',
  selectedRoadType?: RoadType,
) {
  const onRemoveRoad = vi.fn();
  const onRoadType = vi.fn();
  renderWithProviders(
    <TulipControls
      tulipEditable={tulipEditable}
      selectedRoad={selectedRoad}
      selectedRoadType={selectedRoadType}
      onRoadType={onRoadType}
      onRemoveRoad={onRemoveRoad}
    />,
    { locale },
  );
  return { onRemoveRoad, onRoadType };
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

  describe('road type buttons', () => {
    it('add a road of each type, from the least to the most important, with none selected', () => {
      const { onRoadType } = renderControls(true, null);
      const names = [
        'Add: Low visibility path',
        'Add: Cross-country',
        'Add: Narrow road / paved lane',
        'Add: Road',
        'Add: Main road',
        'Add: Dual carriageway / motorway',
      ];
      const buttons = screen
        .getAllByRole('button')
        .filter((button) => button.getAttribute('aria-label')?.startsWith('Add: '));

      expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual(names);
      fireEvent.click(screen.getByRole('button', { name: 'Add: Main road' }));
      expect(onRoadType).toHaveBeenCalledExactlyOnceWith('tarmacRoad');
    });

    it('change the selected road, showing its type pressed', () => {
      const { onRoadType } = renderControls(true, { kind: 'road', index: 0 }, 'en', 'track');

      const current = screen.getByRole('button', { name: 'Change road to: Road' });
      const other = screen.getByRole('button', { name: 'Change road to: Cross-country' });
      fireEvent.click(other);

      expect(current).toHaveAttribute('aria-pressed', 'true');
      expect(other).toHaveAttribute('aria-pressed', 'false');
      expect(onRoadType).toHaveBeenCalledExactlyOnceWith('offTrack');
    });

    it('cannot be used without a waypoint, and say why', async () => {
      const { onRoadType } = renderControls(false, null);
      const button = screen.getByRole('button', { name: 'Add: Road' });

      fireEvent.click(button);
      fireEvent.focus(button);

      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(onRoadType).not.toHaveBeenCalled();
      expect(await screen.findByText('Select a waypoint first.')).toBeInTheDocument();
    });

    it('speak Spanish', () => {
      renderControls(true, { kind: 'roadOut' }, 'es', 'dualCarriageway');

      expect(
        screen.getByRole('button', { name: 'Cambiar camino a: Autovía / autopista' }),
      ).toHaveAttribute('aria-pressed', 'true');
      expect(
        screen.getByRole('button', { name: 'Cambiar camino a: Camino poco visible' }),
      ).toBeInTheDocument();
    });
  });
});
