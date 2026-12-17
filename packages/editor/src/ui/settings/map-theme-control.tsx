// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { type Icon, IconAppWindow, IconMoon, IconSun } from '@tabler/icons-react';
import { useTranslations } from 'use-intl';

import { type MapThemeSetting, SETTING_OPTIONS } from '../../ports/settings-storage';
import { useSettingsStore } from '../../state/settings-store-context';
import { IconChoiceSetting } from './icon-choice-setting';

/** The icon of each map theme. */
const MAP_THEME_ICONS: Record<MapThemeSetting, Icon> = {
  light: IconSun,
  dark: IconMoon,
  app: IconAppWindow,
};

/** Chooses whether the map is drawn light, dark, or as the app is shown. */
export function MapThemeControl() {
  const t = useTranslations('settings.appearance.mapTheme');
  const mapTheme = useSettingsStore((state) => state.settings.mapTheme);
  const setSetting = useSettingsStore((state) => state.setSetting);

  return (
    <IconChoiceSetting
      label={t('label')}
      description={t('description')}
      options={SETTING_OPTIONS.mapTheme.map((theme) => ({
        value: theme,
        icon: MAP_THEME_ICONS[theme],
        name: t(theme),
      }))}
      value={mapTheme}
      onChange={(theme) => setSetting('mapTheme', theme)}
      saveFailedMessage={t('saveFailed')}
    />
  );
}
