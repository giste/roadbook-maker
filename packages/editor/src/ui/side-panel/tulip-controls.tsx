// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Group } from '@mantine/core';
import type { RoadRef } from '@roadbook-maker/tulip-editor';
import { IconRoadOff } from '@tabler/icons-react';
import { useTranslations } from 'use-intl';

import { IconAction } from '../icon-action';

/** Props of {@link TulipControls}. */
export interface TulipControlsProps {
  /** Whether a waypoint is selected whose tulip can be edited. */
  readonly tulipEditable: boolean;
  /** The road selected in its tulip, or null for none. */
  readonly selectedRoad: RoadRef | null;
  /** Called when the user removes the selected road, one of the tulip's other roads. */
  readonly onRemoveRoad: () => void;
}

/**
 * The controls that edit the selected waypoint's tulip, below the roadbook. For now, a button
 * that removes the selected road. Only one of the other roads can be removed: the way in and
 * the way out are always there. A button that cannot be used says why in its tooltip.
 */
export function TulipControls({ tulipEditable, selectedRoad, onRemoveRoad }: TulipControlsProps) {
  const t = useTranslations('tulipControls');
  const removeReason = !tulipEditable
    ? t('selectWaypointFirst')
    : selectedRoad?.kind === 'road'
      ? undefined
      : t('selectRoadFirst');

  return (
    <Group gap="xs" wrap="nowrap">
      <IconAction
        label={t('removeRoad')}
        icon={IconRoadOff}
        disabledReason={removeReason}
        onClick={onRemoveRoad}
      />
    </Group>
  );
}
