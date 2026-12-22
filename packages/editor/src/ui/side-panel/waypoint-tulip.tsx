// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { DARK_COLOR_SCHEME, LIGHT_COLOR_SCHEME } from '@giste/theme';
import { alpha, Box, Center, Text, useComputedColorScheme } from '@mantine/core';
import { TULIP_CANVAS, type Tulip, tulipOf, type Waypoint } from '@roadbook-maker/core';
import { type RoadRef, TulipView } from '@roadbook-maker/tulip-editor';
import { useTranslations } from 'use-intl';

/** Opacity of the centre line of a dual carriageway among the other roads, as in Navigator. */
const INK_SECONDARY_ALPHA = 0.5;

/** Props of {@link WaypointTulip}. */
export interface WaypointTulipProps {
  /** The waypoint's number in the roadbook, to name its tulip. */
  readonly number: number;
  /** The waypoint, with the tulip the user drew, if they did. */
  readonly waypoint: Waypoint;
  /** The waypoint's turn, or `undefined` while a segment next to it is being routed. */
  readonly turn: number | undefined;
  /** The width of the tulip, in pixels. */
  readonly width: number;
  /** The road selected in the tulip, while it can be edited. Absent or null: none. */
  readonly selectedRoad?: RoadRef | null;
  /** Called with the road the user selects in the tulip, or null for none. */
  readonly onSelectRoad?: (road: RoadRef | null) => void;
  /** The handle selected in that road, by its index. Absent or null: none. */
  readonly selectedHandle?: number | null;
  /** Called with the handle the user selects in that road, or null for none. */
  readonly onSelectHandle?: (handle: number | null) => void;
  /** Called with the edited tulip. Given, the tulip can be edited; absent, it is read-only. */
  readonly onChange?: (tulip: Tulip) => void;
}

/**
 * The tulip of a waypoint, in its row of the roadbook: the one the user drew or, until they
 * draw it, the default tulip, made from the waypoint's turn (core's `tulipOf`). With
 * `onChange`, the user can edit it: they tap a road to select it (`selectedRoad`, kept by the
 * parent) and drag its ends and handles, and tap a handle to select it (`selectedHandle`). While the turn is not known yet it says so, in the same space, so
 * the rows do not change height.
 */
export function WaypointTulip({
  number,
  waypoint,
  turn,
  width,
  selectedRoad = null,
  onSelectRoad,
  selectedHandle = null,
  onSelectHandle,
  onChange,
}: WaypointTulipProps) {
  const t = useTranslations('roadbook');
  // Konva draws on a canvas, which cannot read CSS variables: it needs the colours themselves.
  // As in Roadbook Navigator's app theme style: ink in the text colour, the track in primary,
  // and a dual carriageway's centre line in the colour on primary, or the ink half see-through.
  const scheme = useComputedColorScheme('light', { getInitialValueInEffect: false });
  const palette = scheme === 'dark' ? DARK_COLOR_SCHEME : LIGHT_COLOR_SCHEME;
  const colors = {
    ink: palette.onSurface,
    track: palette.primary,
    inkSecondary: alpha(palette.onSurface, INK_SECONDARY_ALPHA),
    trackSecondary: palette.onPrimary,
  };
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
      <TulipView
        tulip={tulipOf(waypoint, turn)}
        width={width}
        colors={colors}
        selectedRoad={selectedRoad}
        onSelectRoad={onSelectRoad}
        selectedHandle={selectedHandle}
        onSelectHandle={onSelectHandle}
        onChange={onChange}
      />
    </Box>
  );
}
