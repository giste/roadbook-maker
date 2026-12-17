// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Box, Group, Stack, Text, UnstyledButton, VisuallyHidden } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { useTranslations } from 'use-intl';

import { useFormatDistance } from '../use-format-distance';

/** Props of {@link DistanceSection}. */
export interface DistanceSectionProps {
  /** The waypoint's number in the roadbook. */
  readonly number: number;
  /** Its distance from the start, in metres, or `undefined` while it is being calculated. */
  readonly total: number | undefined;
  /** Its distance from the previous waypoint, in metres, or `undefined` as above. */
  readonly fromPrevious: number | undefined;
  /** Whether the waypoint needs review, to show a warning icon by its number. */
  readonly needsReview: boolean;
}

/**
 * The first section of a waypoint's row in the roadbook, laid out as in Roadbook Navigator:
 * the total distance, big, on top, and at the bottom the distance from the previous waypoint,
 * in a box, and the waypoint's number. Distances are kilometres with no unit, as in a paper
 * roadbook; a hidden label names each one for screen readers.
 *
 * The number is a button, so the row can be reached by keyboard; it does nothing itself:
 * the row handles the click.
 */
export function DistanceSection({
  number,
  total,
  fromPrevious,
  needsReview,
}: DistanceSectionProps) {
  const t = useTranslations('roadbook');
  const formatDistance = useFormatDistance({ unit: false });
  const distance = (metres: number | undefined) =>
    metres === undefined ? t('calculating') : formatDistance(metres);

  return (
    <Stack h="100%" justify="space-between" gap={0} p={4}>
      <Text fz="xl" fw={700} ta="center">
        <VisuallyHidden>{t('total')} </VisuallyHidden>
        {distance(total)}
      </Text>
      <Group justify="space-between" align="flex-end" gap={4} wrap="nowrap">
        <Text fz="md" px={2} bd="1px solid currentColor">
          <VisuallyHidden>{t('fromPrevious')} </VisuallyHidden>
          {distance(fromPrevious)}
        </Text>
        <Group gap={2} wrap="nowrap">
          {needsReview && (
            <Text component="span" c="secondary" role="img" aria-label={t('needsReview')}>
              <IconAlertTriangle size="1em" aria-hidden />
            </Text>
          )}
          <Box bg="var(--mantine-primary-color-filled)" c="var(--mantine-primary-color-contrast)">
            <UnstyledButton aria-label={t('select', { number })} c="inherit" fz="sm" px={4}>
              {number}
            </UnstyledButton>
          </Box>
        </Group>
      </Group>
    </Stack>
  );
}
