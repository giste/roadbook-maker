// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { useComputedColorScheme } from '@mantine/core';

import { useSettingsStore } from '../../state/settings-store-context';
import type { MapColorScheme } from './base-maps';

/**
 * Whether the map is drawn light or dark, from the map theme setting: `light` or `dark` as
 * chosen, or, for `app`, the scheme the app is shown in. When the app follows the system,
 * that is the system's, and the map changes with it.
 *
 * @returns `light` or `dark`.
 */
export function useMapColorScheme(): MapColorScheme {
  const mapTheme = useSettingsStore((state) => state.settings.mapTheme);
  // Mantine resolves the app's `auto` into the system's scheme. Reading it at once, not in an
  // effect, so the map is not first created in the wrong scheme.
  const appScheme = useComputedColorScheme('light', { getInitialValueInEffect: false });
  return mapTheme === 'app' ? appScheme : mapTheme;
}
