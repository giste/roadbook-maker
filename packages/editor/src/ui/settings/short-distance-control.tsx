// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Group, Input, Stack, Text } from '@mantine/core';
import { IconMinus, IconPlus, IconRestore } from '@tabler/icons-react';
import { useId, useState } from 'react';
import { useFormatter, useTranslations } from 'use-intl';

import {
  DEFAULT_SETTINGS,
  SETTING_OPTIONS,
  type ShortDistanceSetting,
} from '../../ports/settings-storage';
import { useSettingsStore } from '../../state/settings-store-context';
import { IconAction } from '../icon-action';
import { ToneAlert } from '../tone-alert';

/**
 * Chooses the short distance: the distance from the previous waypoint up to which the roadbook
 * highlights a waypoint. As in Roadbook Navigator's settings, a stepper: a button for a shorter
 * distance, the distance, a button for a longer one, each a step of the setting's options, filled
 * in the primary role, and a button that restores the default, filled in the secondary role, so it
 * stands apart. A button that cannot be used now is disabled, and its tooltip says why. The
 * change applies at once; if saving fails, a warning says it will not be remembered.
 */
export function ShortDistanceControl() {
  const t = useTranslations('settings.roadbook.shortDistance');
  const format = useFormatter();
  const shortDistance = useSettingsStore((state) => state.settings.shortDistance);
  const setSetting = useSettingsStore((state) => state.setSetting);
  const [saveFailed, setSaveFailed] = useState(false);
  // Input.Wrapper gives its label the id `${id}-label` and its description `${id}-description`.
  const id = useId();

  const options = SETTING_OPTIONS.shortDistance;
  const index = options.indexOf(shortDistance);
  const shorter = options[index - 1];
  const longer = options[index + 1];

  const choose = (distance: ShortDistanceSetting) => {
    setSaveFailed(!setSetting('shortDistance', distance).ok);
  };

  return (
    <Stack gap="xs">
      {/* A `div` label, because a `label` element can only name a single input. */}
      <Input.Wrapper id={id} labelElement="div" label={t('label')} description={t('description')}>
        <Group
          role="group"
          aria-labelledby={`${id}-label`}
          aria-describedby={`${id}-description`}
          gap="xs"
          mt="xs"
        >
          <IconAction
            label={t('shorter')}
            variant="filled"
            icon={IconMinus}
            disabledReason={shorter === undefined ? t('shortest') : undefined}
            onClick={() => {
              if (shorter !== undefined) choose(shorter);
            }}
          />
          {/* Read again by screen readers when it changes. */}
          <Text miw="5em" ta="center" fw={700} aria-live="polite">
            {format.number(shortDistance, { style: 'unit', unit: 'meter' })}
          </Text>
          <IconAction
            label={t('longer')}
            variant="filled"
            icon={IconPlus}
            disabledReason={longer === undefined ? t('longest') : undefined}
            onClick={() => {
              if (longer !== undefined) choose(longer);
            }}
          />
          <IconAction
            label={t('restore')}
            variant="filled"
            color="secondary"
            icon={IconRestore}
            disabledReason={
              shortDistance === DEFAULT_SETTINGS.shortDistance ? t('isDefault') : undefined
            }
            onClick={() => {
              choose(DEFAULT_SETTINGS.shortDistance);
            }}
          />
        </Group>
      </Input.Wrapper>
      {saveFailed && <ToneAlert tone="warning">{t('saveFailed')}</ToneAlert>}
    </Stack>
  );
}
