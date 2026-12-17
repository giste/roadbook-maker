// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { DARK_COLOR_SCHEME, LIGHT_COLOR_SCHEME } from '@giste/theme';
import { Box, Center, Text, useComputedColorScheme } from '@mantine/core';
import { defaultTulip, TULIP_CANVAS } from '@roadbook-maker/core';
import { TulipView } from '@roadbook-maker/tulip-editor';
import { useTranslations } from 'use-intl';

/** Props of {@link WaypointTulip}. */
export interface WaypointTulipProps {
  /** The waypoint's number in the roadbook, to name its tulip. */
  readonly number: number;
  /** The waypoint's turn, or `undefined` while a segment next to it is being routed. */
  readonly turn: number | undefined;
  /** The width of the tulip, in pixels. */
  readonly width: number;
}

/**
 * The tulip of a waypoint, in its row of the roadbook. Until the user draws it, it is the
 * default tulip, made from the waypoint's turn (core's `defaultTulip`). While the turn is not
 * known yet it says so, in the same space, so the rows do not change height.
 */
export function WaypointTulip({ number, turn, width }: WaypointTulipProps) {
  const t = useTranslations('roadbook');
  // Konva draws on a canvas, which cannot read CSS variables: it needs the colours themselves.
  // As in Roadbook Navigator's app theme style: ink in the text colour, the track in primary.
  const scheme = useComputedColorScheme('light', { getInitialValueInEffect: false });
  const palette = scheme === 'dark' ? DARK_COLOR_SCHEME : LIGHT_COLOR_SCHEME;
  const colors = { ink: palette.onSurface, track: palette.primary };
  const height = (width * TULIP_CANVAS.height) / TULIP_CANVAS.width;

  if (turn === undefined) {
    return (
      <Center w={width} h={height}>
        <Text size="sm" c="dimmed">
          {t('calculating')}
        </Text>
      </Center>
    );
  }

  return (
    // The canvas has no text, so the box tells assistive technology what it shows.
    <Box w={width} h={height} role="img" aria-label={t('tulip.label', { number })}>
      <TulipView tulip={defaultTulip(turn)} width={width} colors={colors} />
    </Box>
  );
}
