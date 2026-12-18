// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Box, Text, UnstyledButton, VisuallyHidden } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import type { CSSProperties } from 'react';
import { useTranslations } from 'use-intl';

import { useFormatDistance } from '../use-format-distance';
import { FIT_LINE_HEIGHT, fitFontSize } from './fit-font-size';

// Share of the section's height taken by each of its parts, from top to bottom, as in
// Roadbook Navigator's DistanceSection. The reset line, danger bar and reset partial are empty
// for now, but keep their place, so the parts below are where they are in Roadbook Navigator.

const TOTAL_WEIGHT = 0.33;
const RESET_LINE_WEIGHT = 0.02;
const DANGER_BAR_WEIGHT = 0.05;
const RESET_PARTIAL_WEIGHT = 0.28;
const GAP_WEIGHT = 0.12;
const BOTTOM_WEIGHT = 0.2;

/** Where the bottom row starts, as a share of the height. */
const BOTTOM_TOP =
  TOTAL_WEIGHT + RESET_LINE_WEIGHT + DANGER_BAR_WEIGHT + RESET_PARTIAL_WEIGHT + GAP_WEIGHT;

// Shares of the bottom row's width: the distance from the previous waypoint, a gap, and the
// number.

const FROM_PREVIOUS_WEIGHT = 0.5;
const BOTTOM_GAP_WEIGHT = 0.25;
const NUMBER_WEIGHT = 0.25;

// Shares of the bottom row's height in the number's column: a gap, then the number.

const NUMBER_TOP_GAP_WEIGHT = 0.3;
const NUMBER_HEIGHT_WEIGHT = 0.7;

/** How visible the review warning is behind the texts, from 0 to 1. */
const REVIEW_ICON_OPACITY = 0.5;

/** The width of the box around the distance from the previous waypoint, in pixels. */
const BOX_LINE = 1;

/** Props of {@link DistanceSection}. */
export interface DistanceSectionProps {
  /** The side of the section, a square, in pixels. */
  readonly size: number;
  /** The waypoint's number in the roadbook. */
  readonly number: number;
  /** Its distance from the start, in metres, or `undefined` while it is being calculated. */
  readonly total: number | undefined;
  /** Its distance from the previous waypoint, in metres, or `undefined` as above. */
  readonly fromPrevious: number | undefined;
  /** Whether the waypoint needs review, to show a warning icon behind the section. */
  readonly needsReview: boolean;
  /**
   * Whether the waypoint comes soon after the previous one, to highlight the section (see
   * `comesSoonAfterPrevious` in core). `false` if absent.
   */
  readonly comesSoon?: boolean;
}

/** A box at a place of the section, in pixels from its top-left corner. */
function placed(left: number, top: number, width: number, height: number): CSSProperties {
  return { position: 'absolute', left, top, width, height };
}

/**
 * The first section of a waypoint's row in the roadbook, a square, laid out as Roadbook
 * Navigator's: the total distance on top, and at the bottom the distance from the previous
 * waypoint, in a box, and the waypoint's number, light on dark (or dark on light). Each text is
 * as large as its place allows, as there (see {@link fitFontSize}). Distances are kilometres with
 * no unit, as in a paper roadbook; a hidden label names each one for screen readers. A waypoint
 * that needs review has a large warning icon behind the texts, and one that comes soon after the
 * previous one is highlighted.
 *
 * The number is a button, so the row can be reached by keyboard; it does nothing itself:
 * the row handles the click.
 */
export function DistanceSection({
  size,
  number,
  total,
  fromPrevious,
  needsReview,
  comesSoon = false,
}: DistanceSectionProps) {
  const t = useTranslations('roadbook');
  const formatDistance = useFormatDistance({ unit: false });
  const distance = (metres: number | undefined) =>
    metres === undefined ? t('calculating') : formatDistance(metres);

  const totalText = distance(total);
  const totalHeight = TOTAL_WEIGHT * size;

  const bottomTop = BOTTOM_TOP * size;
  const bottomHeight = BOTTOM_WEIGHT * size;
  const fromPreviousText = distance(fromPrevious);
  const fromPreviousWidth = FROM_PREVIOUS_WEIGHT * size;

  const numberLeft = (FROM_PREVIOUS_WEIGHT + BOTTOM_GAP_WEIGHT) * size;
  const numberTop = bottomTop + NUMBER_TOP_GAP_WEIGHT * bottomHeight;
  const numberWidth = NUMBER_WEIGHT * size;
  const numberHeight = NUMBER_HEIGHT_WEIGHT * bottomHeight;

  /** Text as large as fits its box, centred, with digits of equal width. */
  const fitted = (text: string, width: number, height: number): CSSProperties => ({
    fontSize: fitFontSize(text, width, height),
    lineHeight: FIT_LINE_HEIGHT,
    textAlign: 'center',
    whiteSpace: 'nowrap',
    fontVariantNumeric: 'tabular-nums',
  });

  return (
    <Box
      pos="relative"
      // Highlighted in the tertiary container role, as Roadbook Navigator's app theme does; the
      // texts and the box take its content colour, as `currentColor`.
      bg={comesSoon ? 'var(--beer-tertiary-container)' : undefined}
      c={comesSoon ? 'var(--beer-on-tertiary-container)' : undefined}
      style={{ width: size, height: size }}
    >
      {needsReview && (
        <Text
          component="span"
          c="secondary"
          role="img"
          aria-label={t('needsReview')}
          style={{
            ...placed(0, 0, size, size),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: REVIEW_ICON_OPACITY,
          }}
        >
          <IconAlertTriangle size={size} aria-hidden />
        </Text>
      )}
      <Text
        fw={700}
        style={{ ...placed(0, 0, size, totalHeight), ...fitted(totalText, size, totalHeight) }}
      >
        <VisuallyHidden>{t('total')} </VisuallyHidden>
        {totalText}
      </Text>
      <Text
        style={{
          ...placed(0, bottomTop, fromPreviousWidth, bottomHeight),
          ...fitted(
            fromPreviousText,
            fromPreviousWidth - 4 * BOX_LINE,
            bottomHeight - 2 * BOX_LINE,
          ),
          border: `${String(BOX_LINE)}px solid currentColor`,
        }}
      >
        <VisuallyHidden>{t('fromPrevious')} </VisuallyHidden>
        {fromPreviousText}
      </Text>
      <UnstyledButton
        aria-label={t('select', { number })}
        bg="var(--beer-inverse-surface)"
        c="var(--beer-inverse-on-surface)"
        style={{
          ...placed(numberLeft, numberTop, numberWidth, numberHeight),
          ...fitted(String(number), numberWidth - 2 * BOX_LINE, numberHeight),
        }}
      >
        {number}
      </UnstyledButton>
    </Box>
  );
}
