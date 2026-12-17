// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { MantineColorSchemeManager } from '@mantine/core';
import type { StoreApi } from 'zustand';

import { DEFAULT_SETTINGS } from '../../ports/settings-storage';
import type { SettingsState } from '../../state/settings-store';

/**
 * Lets Mantine keep its color scheme in the settings store, instead of in its own
 * localStorage entry. Mantine reads the scheme with `get`, and follows every change made to
 * the store, for example from the settings, through `subscribe`.
 *
 * @param store - The settings store.
 * @returns The manager to give to `MantineProvider`'s `colorSchemeManager`.
 */
export function settingsColorSchemeManager(
  store: StoreApi<SettingsState>,
): MantineColorSchemeManager {
  /** Stops listening to the store; set while Mantine is subscribed. */
  let stopListening: (() => void) | undefined;

  return {
    // The store always has a scheme, so Mantine's default is never needed.
    get: () => store.getState().settings.colorScheme,

    // Only called if something uses Mantine's own setColorScheme. The app changes the scheme
    // through the store, which also reports when saving fails.
    set: (colorScheme) => {
      store.getState().setSetting('colorScheme', colorScheme);
    },

    subscribe: (onUpdate) => {
      // zustand calls this on every change of the store, with the new and the old state.
      stopListening = store.subscribe((state, previous) => {
        if (state.settings.colorScheme !== previous.settings.colorScheme) {
          onUpdate(state.settings.colorScheme);
        }
      });
    },

    unsubscribe: () => {
      stopListening?.();
      stopListening = undefined;
    },

    clear: () => {
      store.getState().setSetting('colorScheme', DEFAULT_SETTINGS.colorScheme);
    },
  };
}
