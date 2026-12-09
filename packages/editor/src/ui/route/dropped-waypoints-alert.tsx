// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { useTranslations } from 'use-intl';

import { ToneAlert } from '../tone-alert';

/** Props of {@link DroppedWaypointsAlert}. */
export interface DroppedWaypointsAlertProps {
  /** How many waypoints routing removed since the user last closed the alert. */
  readonly count: number;
  /** Called when the user closes the alert. */
  readonly onClose: () => void;
}

/**
 * Tells the user that routing a segment again removed waypoints, because their road is no
 * longer on the route. It stays until the user closes it: it is about lost work. Nothing
 * when no waypoint was removed.
 */
export function DroppedWaypointsAlert({ count, onClose }: DroppedWaypointsAlertProps) {
  const t = useTranslations('droppedWaypoints');
  if (count === 0) return null;
  return (
    // A warning: work was lost, but nothing is broken.
    <ToneAlert
      tone="warning"
      title={t('title', { count })}
      withCloseButton
      closeButtonLabel={t('close')}
      onClose={onClose}
    >
      {t('message')}
    </ToneAlert>
  );
}
