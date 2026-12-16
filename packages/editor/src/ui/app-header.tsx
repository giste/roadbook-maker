// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Group, Image, Title } from '@mantine/core';

import { APP_NAME } from '../app-info';
import {
  RoadbookFileActions,
  type RoadbookFileActionsProps,
} from './roadbook-file/roadbook-file-actions';
import { SettingsButton } from './settings/settings-button';
import wordmarkUrl from './wordmark.svg';

/**
 * The height of the wordmark, in pixels at the browser's default font size: the title bar's
 * (`HEADER_HEIGHT` in `src/app.tsx`), less a margin.
 */
const WORDMARK_HEIGHT = 44;

/** Props of {@link AppHeader}: what happens when a file is opened, passed to its button. */
export type AppHeaderProps = RoadbookFileActionsProps;

/**
 * The content of the title bar: the wordmark on the left, as the page's main heading, and the
 * buttons to open and save the roadbook and the settings button on the right.
 */
export function AppHeader({ onOpened, onOpenFailed }: AppHeaderProps) {
  return (
    <Group h="100%" px="md" justify="space-between">
      {/* The wordmark is the app name: its alt text gives the heading its name. */}
      <Title order={1}>
        <Image src={wordmarkUrl} alt={APP_NAME} h={WORDMARK_HEIGHT} w="auto" />
      </Title>
      <Group gap="xs">
        <RoadbookFileActions onOpened={onOpened} onOpenFailed={onOpenFailed} />
        <SettingsButton />
      </Group>
    </Group>
  );
}
