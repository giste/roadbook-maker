// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Group, Image, Stack, Text } from '@mantine/core';
import { useTranslations } from 'use-intl';

import { useFormatDistance } from '../use-format-distance';
import wordmarkUrl from '../wordmark.svg';

/** The width of the line around the header, in pixels, as the roadbook's. */
const LINE = 1;

/** Props of {@link RoadbookHeader}. */
export interface RoadbookHeaderProps {
  /** How many waypoints the roadbook has. */
  readonly waypointCount: number;
  /** Its length, in metres, or `undefined` while it is being calculated. */
  readonly length: number | undefined;
  /** The width of the header, in pixels: the roadbook's. */
  readonly width: number;
}

/**
 * The header of the roadbook, above its first waypoint, as Roadbook Navigator's: one cell across
 * the whole width, with a line around it, and everything centred, from top to bottom: the app's
 * wordmark, the roadbook's name, and how many waypoints it has and its length.
 *
 * A roadbook has no name yet, so the header shows a placeholder.
 */
export function RoadbookHeader({ waypointCount, length, width }: RoadbookHeaderProps) {
  const t = useTranslations('roadbook');
  const formatDistance = useFormatDistance();

  return (
    <Stack
      w={width}
      p="md"
      gap="xs"
      align="center"
      // No line at the bottom: the roadbook's top line is there.
      style={{
        border: `${String(LINE)}px solid var(--mantine-color-text)`,
        borderBottom: 'none',
      }}
    >
      {/* The wordmark is decoration here: the app's heading already names the app. */}
      <Image src={wordmarkUrl} alt="" w="100%" mb="xs" />
      <Text fw={700} fz="h3" ta="center" lineClamp={2}>
        {t('header.untitled')}
      </Text>
      <Group gap="lg" justify="center">
        <Text fz="lg">{t('header.waypoints', { count: waypointCount })}</Text>
        <Text fz="lg" style={{ whiteSpace: 'nowrap' }}>
          {length === undefined ? t('calculating') : formatDistance(length)}
        </Text>
      </Group>
    </Stack>
  );
}
