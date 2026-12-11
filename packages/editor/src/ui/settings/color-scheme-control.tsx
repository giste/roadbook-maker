// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { type Icon, IconDeviceDesktop, IconMoon, IconSun } from '@tabler/icons-react';
import { useTranslations } from 'use-intl';

import { COLOR_SCHEME_SETTINGS, type ColorSchemeSetting } from '../../ports/settings-storage';
import { useSettingsStore } from '../../state/settings-store-context';
import { IconChoiceSetting } from './icon-choice-setting';

/** The icon of each colour scheme. */
const SCHEME_ICONS: Record<ColorSchemeSetting, Icon> = {
  light: IconSun,
  dark: IconMoon,
  auto: IconDeviceDesktop,
};

/**
 * Chooses the app's colour scheme: light, dark or the system's. Its label says "App theme",
 * to tell it from the map theme.
 */
export function ColorSchemeControl() {
  const t = useTranslations('settings.appearance.appTheme');
  const colorScheme = useSettingsStore((state) => state.settings.colorScheme);
  const setColorScheme = useSettingsStore((state) => state.setColorScheme);

  return (
    <IconChoiceSetting
      label={t('label')}
      description={t('description')}
      options={COLOR_SCHEME_SETTINGS.map((scheme) => ({
        value: scheme,
        icon: SCHEME_ICONS[scheme],
        name: t(scheme),
      }))}
      value={colorScheme}
      onChange={setColorScheme}
      saveFailedMessage={t('saveFailed')}
    />
  );
}
