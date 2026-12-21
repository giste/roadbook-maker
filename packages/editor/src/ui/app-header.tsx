// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Group, Image, Title } from '@mantine/core';

import { APP_NAME } from '../app-info';
import {
  RoadbookFileActions,
  type RoadbookFileActionsProps,
} from './roadbook-file/roadbook-file-actions';
import { SettingsButton } from './settings/settings-button';

/**
 * The app's icon, the same as the browser tab's. It is in `public/`, so Vite serves it as it
 * is at the site's root.
 */
const ICON_URL = `${import.meta.env.BASE_URL}favicon.svg`;

/** The size of the icon, in pixels at the browser's default font size. */
const ICON_SIZE = 28;

/** Props of {@link AppHeader}: what happens when a file is opened, passed to its button. */
export type AppHeaderProps = RoadbookFileActionsProps;

/**
 * The content of the title bar: the app's icon and name on the left, as the page's main
 * heading (the roadbook's header below shows the wordmark), and the buttons to open and save
 * the roadbook and the settings button on the right.
 */
export function AppHeader({ onOpened, onOpenFailed }: AppHeaderProps) {
  return (
    <Group h="100%" px="md" justify="space-between">
      {/* The name, in primary, gives the heading its name; the icon is decoration. */}
      <Group gap="xs" wrap="nowrap">
        <Image src={ICON_URL} alt="" h={ICON_SIZE} w={ICON_SIZE} />
        <Title order={1} size="h3" c="var(--beer-primary)">
          {APP_NAME}
        </Title>
      </Group>
      <Group gap="xs">
        <RoadbookFileActions onOpened={onOpened} onOpenFailed={onOpenFailed} />
        <SettingsButton />
      </Group>
    </Group>
  );
}
