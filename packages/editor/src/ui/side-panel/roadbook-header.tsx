// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Group, Image, Stack, Text, VisuallyHidden } from '@mantine/core';
import type { GeoPoint } from '@roadbook-maker/core';
import { IconArrowRight } from '@tabler/icons-react';
import { useTranslations } from 'use-intl';

import { useFormatDistance } from '../use-format-distance';
import { useFormatPosition } from '../use-format-position';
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
  /** Where the route starts: the first waypoint's position. */
  readonly start: GeoPoint;
  /** Where the route ends: the last waypoint's position. */
  readonly end: GeoPoint;
}

/** Props of {@link RouteEnd}. */
interface RouteEndProps {
  /** What the end is, for screen readers: the start or the end. */
  readonly label: string;
  /** Its position. */
  readonly position: GeoPoint;
}

/** One end of the route: its latitude above its longitude, centred on each other. */
function RouteEnd({ label, position }: RouteEndProps) {
  const formatPosition = useFormatPosition();
  const { latitude, longitude } = formatPosition(position);
  return (
    <Stack gap={0} align="center">
      <VisuallyHidden>{label}</VisuallyHidden>
      <Text fz="lg">{latitude}</Text>
      <Text fz="lg">{longitude}</Text>
    </Stack>
  );
}

/**
 * The header of the roadbook, above its first waypoint, as Roadbook Navigator's: one cell across
 * the whole width, with a line around it, and everything centred, from top to bottom: the app's
 * wordmark, the roadbook's name, where it starts and ends, and how many waypoints it has and
 * its length.
 *
 * A roadbook has no name, and no names for its start and end yet, so the header shows a
 * placeholder for the name, and the positions of the first and last waypoints, in degrees and
 * decimal minutes (see {@link useFormatPosition}).
 */
export function RoadbookHeader({ waypointCount, length, width, start, end }: RoadbookHeaderProps) {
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
      <Group gap="sm" justify="center">
        <RouteEnd label={t('header.start')} position={start} />
        <IconArrowRight aria-hidden />
        <RouteEnd label={t('header.end')} position={end} />
      </Group>
      <Group gap="lg" justify="center">
        <Text fz="lg">{t('header.waypoints', { count: waypointCount })}</Text>
        <Text fz="lg" style={{ whiteSpace: 'nowrap' }}>
          {length === undefined ? t('calculating') : formatDistance(length)}
        </Text>
      </Group>
    </Stack>
  );
}
