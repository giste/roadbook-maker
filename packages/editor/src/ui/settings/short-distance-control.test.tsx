// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ShortDistanceSetting } from '../../ports/settings-storage';
import { createSettingsStore } from '../../state/settings-store';
import { FakeSettingsStorage } from '../../test/fake-settings-storage';
import { renderWithProviders } from '../../test/render';
import { ShortDistanceControl } from './short-distance-control';

/** Renders the control with `shortDistance` saved, and returns the storage. */
function renderControl(shortDistance?: ShortDistanceSetting) {
  const storage = new FakeSettingsStorage(shortDistance === undefined ? {} : { shortDistance });
  const settingsStore = createSettingsStore(storage);
  renderWithProviders(<ShortDistanceControl />, { settingsStore });
  return { storage, settingsStore };
}

/** The button named `name`. */
function button(name: string): HTMLElement {
  return screen.getByRole('button', { name });
}

describe('ShortDistanceControl', () => {
  it('shows the short distance of the settings, in a named and described group', () => {
    renderControl(300);

    const group = screen.getByRole('group', { name: 'Highlight close waypoints' });
    expect(group).toHaveAccessibleDescription(
      'Waypoints no farther than this from the previous one are highlighted.',
    );
    expect(group).toHaveTextContent('300 m');
  });

  it('changes and saves the distance a step of 50 m at a time', () => {
    const { storage, settingsStore } = renderControl();

    fireEvent.click(button('Longer'));
    expect(settingsStore.getState().settings.shortDistance).toBe(300);

    fireEvent.click(button('Shorter'));
    fireEvent.click(button('Shorter'));
    expect(settingsStore.getState().settings.shortDistance).toBe(200);
    expect(storage.settings.shortDistance).toBe(200);
    expect(screen.getByText('200 m')).toBeInTheDocument();
  });

  it('disables shorter at the shortest distance', () => {
    renderControl(100);
    expect(button('Shorter')).toHaveAttribute('aria-disabled', 'true');
    expect(button('Longer')).not.toHaveAttribute('aria-disabled');
  });

  it('disables longer at the longest distance', () => {
    const { settingsStore } = renderControl(500);

    fireEvent.click(button('Longer'));

    expect(button('Longer')).toHaveAttribute('aria-disabled', 'true');
    expect(settingsStore.getState().settings.shortDistance).toBe(500);
  });

  it('restores the default, and is disabled at the default', () => {
    const { settingsStore } = renderControl(450);

    fireEvent.click(button('Restore the default'));

    expect(settingsStore.getState().settings.shortDistance).toBe(250);
    expect(button('Restore the default')).toHaveAttribute('aria-disabled', 'true');
  });

  it('warns when the distance cannot be saved', () => {
    const storage = new FakeSettingsStorage();
    storage.blocked = true;
    renderWithProviders(<ShortDistanceControl />, {
      settingsStore: createSettingsStore(storage),
    });

    fireEvent.click(button('Longer'));

    expect(screen.getByRole('status')).toHaveTextContent('distance will not be remembered');
  });

  it('names the setting in Spanish', () => {
    renderWithProviders(<ShortDistanceControl />, { locale: 'es' });

    expect(screen.getByRole('group', { name: 'Resaltar waypoints cercanos' })).toHaveTextContent(
      '250 m',
    );
  });
});
