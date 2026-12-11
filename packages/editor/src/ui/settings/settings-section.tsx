// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Stack, Title } from '@mantine/core';
import { type ReactNode, useId } from 'react';

/** Props of {@link SettingsSection}. */
export interface SettingsSectionProps {
  /** The section's heading, already translated, such as "Appearance". */
  readonly title: string;
  /** Its settings: each one with Mantine's label and description (editor README, Settings). */
  readonly children: ReactNode;
}

/**
 * A group of related settings under a heading. It is a `section` named by its heading, so
 * screen readers list it as a region.
 */
export function SettingsSection({ title, children }: SettingsSectionProps) {
  const titleId = useId();
  return (
    <Stack component="section" aria-labelledby={titleId} gap="sm">
      {/* The modal's title is the h2, so sections are h3, sized to stay below it. In the
          primary role, as the section titles of Roadbook Navigator's settings. */}
      <Title order={3} size="h5" c="var(--beer-primary)" id={titleId}>
        {title}
      </Title>
      {children}
    </Stack>
  );
}
