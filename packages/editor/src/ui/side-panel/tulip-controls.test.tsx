// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { RoadRef, RoadType } from '@roadbook-maker/core';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../test/render';
import { TulipControls } from './tulip-controls';

/** What the controls are rendered with: a waypoint's tulip, and nothing selected, by default. */
interface ControlsState {
  readonly tulipEditable?: boolean;
  readonly selectedRoad?: RoadRef | null;
  readonly selectedHandle?: number | null;
  readonly selectedRoadType?: RoadType;
  readonly locale?: 'en' | 'es';
}

/** Renders the controls, and returns their callbacks. */
function renderControls({
  tulipEditable = true,
  selectedRoad = null,
  selectedHandle = null,
  selectedRoadType,
  locale = 'en',
}: ControlsState = {}) {
  const onRoadType = vi.fn();
  const onAddPoint = vi.fn();
  const onRemove = vi.fn();
  renderWithProviders(
    <TulipControls
      tulipEditable={tulipEditable}
      selectedRoad={selectedRoad}
      selectedHandle={selectedHandle}
      selectedRoadType={selectedRoadType}
      onRoadType={onRoadType}
      onAddPoint={onAddPoint}
      onRemove={onRemove}
    />,
    { locale },
  );
  return { onRoadType, onAddPoint, onRemove };
}

/** Focuses `button`, and waits for its tooltip to say `text`. */
async function expectTooltip(button: HTMLElement, text: string) {
  fireEvent.focus(button);
  expect(await screen.findByText(text)).toBeInTheDocument();
}

const SIDE_ROAD: RoadRef = { kind: 'road', index: 0 };

describe('TulipControls', () => {
  describe('remove button', () => {
    it('removes the selected bend point, and says so', () => {
      const { onRemove } = renderControls({ selectedRoad: { kind: 'roadOut' }, selectedHandle: 0 });
      const remove = screen.getByRole('button', { name: 'Remove bend point' });

      fireEvent.click(remove);

      expect(remove).not.toHaveAttribute('aria-disabled');
      expect(onRemove).toHaveBeenCalledOnce();
    });

    it('removes the selected road, when it is one of the other roads', () => {
      const { onRemove } = renderControls({ selectedRoad: SIDE_ROAD });

      fireEvent.click(screen.getByRole('button', { name: 'Remove road' }));

      expect(onRemove).toHaveBeenCalledOnce();
    });

    it.each<{ name: string; state: ControlsState; label: string; reason: string }>([
      {
        name: 'the way out',
        state: { selectedRoad: { kind: 'roadOut' } },
        label: 'Remove road',
        reason: 'The way in and the way out cannot be removed.',
      },
      {
        name: 'nothing selected',
        state: {},
        label: 'Remove from tulip',
        reason: 'Select a road or a bend point first.',
      },
      {
        name: 'no waypoint',
        state: { tulipEditable: false, selectedRoad: SIDE_ROAD },
        label: 'Remove road',
        reason: 'Select a waypoint first.',
      },
    ])('cannot remove with $name, and says why', async ({ state, label, reason }) => {
      const { onRemove } = renderControls(state);
      const remove = screen.getByRole('button', { name: label });

      fireEvent.click(remove);

      expect(remove).toHaveAttribute('aria-disabled', 'true');
      expect(onRemove).not.toHaveBeenCalled();
      await expectTooltip(remove, reason);
    });

    it('speaks Spanish', () => {
      renderControls({ selectedRoad: SIDE_ROAD, locale: 'es' });

      expect(screen.getByRole('button', { name: 'Quitar camino' })).toBeInTheDocument();
    });
  });

  describe('add bend point button', () => {
    it('adds a bend point to the selected road', () => {
      const { onAddPoint } = renderControls({ selectedRoad: { kind: 'roadOut' } });

      fireEvent.click(screen.getByRole('button', { name: 'Add bend point' }));

      expect(onAddPoint).toHaveBeenCalledOnce();
    });

    it('cannot be used with no road selected, and says why', async () => {
      const { onAddPoint } = renderControls();
      const add = screen.getByRole('button', { name: 'Add bend point' });

      fireEvent.click(add);

      expect(add).toHaveAttribute('aria-disabled', 'true');
      expect(onAddPoint).not.toHaveBeenCalled();
      await expectTooltip(add, 'Select a road first.');
    });

    it('speaks Spanish', () => {
      renderControls({ locale: 'es' });

      expect(screen.getByRole('button', { name: 'Añadir punto de curva' })).toBeInTheDocument();
    });
  });

  describe('road type buttons', () => {
    it('are a group, named after what they choose', () => {
      renderControls();

      expect(screen.getByRole('group', { name: 'Road type' })).toBeInTheDocument();
    });

    it('add a road of each type, from the least to the most important, with none selected', () => {
      const { onRoadType } = renderControls();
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
      const { onRoadType } = renderControls({ selectedRoad: SIDE_ROAD, selectedRoadType: 'track' });

      const current = screen.getByRole('button', { name: 'Change to: Road' });
      const other = screen.getByRole('button', { name: 'Change to: Cross-country' });
      fireEvent.click(other);

      expect(current).toHaveAttribute('aria-pressed', 'true');
      expect(other).toHaveAttribute('aria-pressed', 'false');
      expect(onRoadType).toHaveBeenCalledExactlyOnceWith('offTrack');
    });

    it('cannot be used without a waypoint, and say why', async () => {
      const { onRoadType } = renderControls({ tulipEditable: false });
      const button = screen.getByRole('button', { name: 'Add: Road' });

      fireEvent.click(button);
      fireEvent.focus(button);

      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(onRoadType).not.toHaveBeenCalled();
      expect(await screen.findByText('Select a waypoint first.')).toBeInTheDocument();
    });

    it('speak Spanish', () => {
      renderControls({
        selectedRoad: { kind: 'roadOut' },
        selectedRoadType: 'dualCarriageway',
        locale: 'es',
      });

      expect(
        screen.getByRole('button', { name: 'Cambiar a: Autovía / autopista' }),
      ).toHaveAttribute('aria-pressed', 'true');
      expect(
        screen.getByRole('button', { name: 'Cambiar a: Camino poco visible' }),
      ).toBeInTheDocument();
    });
  });
});
