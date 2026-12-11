// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Center, Input, SegmentedControl, Stack, Tooltip, VisuallyHidden } from '@mantine/core';
import { type Icon, IconDeviceDesktop, IconMoon, IconSun } from '@tabler/icons-react';
import { useId, useState } from 'react';
import { useTranslations } from 'use-intl';

import { COLOR_SCHEME_SETTINGS, type ColorSchemeSetting } from '../../ports/settings-storage';
import { useSettingsStore } from '../../state/settings-store-context';
import { ToneAlert } from '../tone-alert';

/** The icon of each colour scheme. */
const SCHEME_ICONS: Record<ColorSchemeSetting, Icon> = {
  light: IconSun,
  dark: IconMoon,
  auto: IconDeviceDesktop,
};

/** Tells whether `value`, a string from the control, is a colour scheme. */
function isColorSchemeSetting(value: string): value is ColorSchemeSetting {
  return COLOR_SCHEME_SETTINGS.some((scheme) => scheme === value);
}

/**
 * Chooses the app's colour scheme: light, dark or the system's. Its label says "App theme",
 * to tell it from a map theme later. Each option is an icon with its name in a tooltip, and
 * hidden text for screen readers. The change applies at once and is saved; if saving fails,
 * a warning says it will not be remembered.
 */
export function ColorSchemeControl() {
  const t = useTranslations('settings.appearance.appTheme');
  const colorScheme = useSettingsStore((state) => state.settings.colorScheme);
  const setColorScheme = useSettingsStore((state) => state.setColorScheme);
  const [saveFailed, setSaveFailed] = useState(false);
  // Input.Wrapper gives its label the id `${id}-label` and its description
  // `${id}-description`, so the group of options can point to them.
  const id = useId();

  const data = COLOR_SCHEME_SETTINGS.map((scheme) => {
    const SchemeIcon = SCHEME_ICONS[scheme];
    return {
      value: scheme,
      label: (
        <Tooltip label={t(scheme)}>
          <Center>
            <SchemeIcon size={18} aria-hidden />
            {/* The option's accessible name: the icon alone has none. */}
            <VisuallyHidden>{t(scheme)}</VisuallyHidden>
          </Center>
        </Tooltip>
      ),
    };
  });

  return (
    <Stack gap="xs">
      {/* Mantine's label and description, as every setting has (editor README, Settings).
          A `div` label, because a `label` element can only name a single input. */}
      <Input.Wrapper id={id} labelElement="div" label={t('label')} description={t('description')}>
        <SegmentedControl
          // As wide as the modal, a little below the description.
          fullWidth
          mt="xs"
          aria-labelledby={`${id}-label`}
          aria-describedby={`${id}-description`}
          data={data}
          value={colorScheme}
          onChange={(value) => {
            // The control only gives back the values of `data`; the check is for TypeScript.
            if (!isColorSchemeSetting(value)) return;
            setSaveFailed(!setColorScheme(value).ok);
          }}
        />
      </Input.Wrapper>
      {saveFailed && <ToneAlert tone="warning">{t('saveFailed')}</ToneAlert>}
    </Stack>
  );
}
