// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Center, Input, SegmentedControl, Stack, Tooltip, VisuallyHidden } from '@mantine/core';
import type { Result } from '@roadbook-maker/core';
import type { Icon } from '@tabler/icons-react';
import { useId, useState } from 'react';

import type { SettingsStorageError } from '../../ports/settings-storage';
import { ToneAlert } from '../tone-alert';

/** One option of an {@link IconChoiceSetting}. */
export interface IconChoiceOption<T extends string> {
  /** The value the setting takes when this option is chosen. */
  readonly value: T;
  /** Its icon, a component of `@tabler/icons-react`. */
  readonly icon: Icon;
  /** Its name, already translated: shown in its tooltip and read by screen readers. */
  readonly name: string;
}

/** Props of {@link IconChoiceSetting}. */
export interface IconChoiceSettingProps<T extends string> {
  /** The setting's name, already translated. */
  readonly label: string;
  /** What the setting does, already translated. */
  readonly description: string;
  /** The options, in the order they are shown. */
  readonly options: readonly IconChoiceOption<T>[];
  /** The option chosen now. */
  readonly value: T;
  /** Chooses an option and saves it; returns whether saving worked. */
  readonly onChange: (value: T) => Result<void, SettingsStorageError>;
  /** The warning shown when the choice could not be saved, already translated. */
  readonly saveFailedMessage: string;
}

/**
 * A setting that is one choice among a few options, each an icon (editor README, Settings):
 * Mantine's label and description, then a `SegmentedControl` as wide as its container. Each
 * option has its name in a tooltip, and in hidden text for screen readers. The change
 * applies at once; if saving fails, a warning says it will not be remembered.
 */
export function IconChoiceSetting<T extends string>({
  label,
  description,
  options,
  value,
  onChange,
  saveFailedMessage,
}: IconChoiceSettingProps<T>) {
  const [saveFailed, setSaveFailed] = useState(false);
  // Input.Wrapper gives its label the id `${id}-label` and its description
  // `${id}-description`, so the group of options can point to them.
  const id = useId();

  const data = options.map(({ value: optionValue, icon: OptionIcon, name }) => ({
    value: optionValue,
    label: (
      <Tooltip label={name}>
        <Center>
          <OptionIcon size={18} aria-hidden />
          {/* The option's accessible name: the icon alone has none. */}
          <VisuallyHidden>{name}</VisuallyHidden>
        </Center>
      </Tooltip>
    ),
  }));

  return (
    <Stack gap="xs">
      {/* A `div` label, because a `label` element can only name a single input. */}
      <Input.Wrapper id={id} labelElement="div" label={label} description={description}>
        <SegmentedControl
          // As wide as its container, a little below the description.
          fullWidth
          mt="xs"
          aria-labelledby={`${id}-label`}
          aria-describedby={`${id}-description`}
          data={data}
          value={value}
          onChange={(chosen) => {
            // The control gives back a plain string: find the option it belongs to.
            const option = options.find((candidate) => candidate.value === chosen);
            if (option === undefined) return;
            setSaveFailed(!onChange(option.value).ok);
          }}
        />
      </Input.Wrapper>
      {saveFailed && <ToneAlert tone="warning">{saveFailedMessage}</ToneAlert>}
    </Stack>
  );
}
