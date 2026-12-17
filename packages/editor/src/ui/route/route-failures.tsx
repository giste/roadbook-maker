// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Stack } from '@mantine/core';
import type { ControlPoint } from '@roadbook-maker/core';
import { useTranslations } from 'use-intl';

import { ToneAlert } from '../tone-alert';
import type { SegmentFailure } from '../../application/segment-routing';

/** Props of {@link RouteFailures}. */
export interface RouteFailuresProps {
  /** The control points of the route, in order, to number the ends of each segment. */
  readonly controlPoints: readonly ControlPoint[];
  /** The segments that could not be routed, and why. */
  readonly failures: readonly SegmentFailure[];
}

/**
 * One alert for each segment that could not be routed: which points it joins, why it
 * failed and what the user can do. Nothing when every segment was routed.
 */
export function RouteFailures({ controlPoints, failures }: RouteFailuresProps) {
  const t = useTranslations('routeFailures');
  if (failures.length === 0) return null;

  // The number of a point in the route, from 1, as the markers show it.
  const numberOf = (point: ControlPoint) =>
    controlPoints.findIndex((candidate) => candidate.id === point.id) + 1;

  return (
    <Stack gap="xs">
      {failures.map(({ ends, error }) => (
        <ToneAlert
          key={`${ends.from.id}>${ends.to.id}`}
          tone="error"
          title={t('title', { from: numberOf(ends.from), to: numberOf(ends.to) })}
        >
          {t(`error.${error.kind}`)}
        </ToneAlert>
      ))}
    </Stack>
  );
}
