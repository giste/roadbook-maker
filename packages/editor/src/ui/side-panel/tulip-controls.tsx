// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Group } from '@mantine/core';
import { ROAD_TYPES, type RoadRef, type RoadType } from '@roadbook-maker/core';
import { RoadTypeIcon } from '@roadbook-maker/tulip-editor';
import { IconRoadOff } from '@tabler/icons-react';
import type { ComponentType, CSSProperties } from 'react';
import { useTranslations } from 'use-intl';

import { IconAction } from '../icon-action';

/** An icon component for each road type, made once, as `IconAction` takes them. */
const ROAD_TYPE_ICONS = Object.fromEntries(
  ROAD_TYPES.map((type) => {
    const Icon = ({ style }: { readonly style?: CSSProperties }) => (
      <RoadTypeIcon type={type} style={style} />
    );
    Icon.displayName = `RoadTypeIcon(${type})`;
    return [type, Icon];
  }),
) as Record<RoadType, ComponentType<{ readonly style?: CSSProperties }>>;

/** Props of {@link TulipControls}. */
export interface TulipControlsProps {
  /** Whether a waypoint is selected whose tulip can be edited. */
  readonly tulipEditable: boolean;
  /** The road selected in its tulip, or null for none. */
  readonly selectedRoad: RoadRef | null;
  /** The type of the selected road, or undefined with none. */
  readonly selectedRoadType: RoadType | undefined;
  /**
   * Called with the road type the user picks: the selected road becomes of that type, or, with
   * none selected, a road of that type is added.
   */
  readonly onRoadType: (type: RoadType) => void;
  /** Called when the user removes the selected road, one of the tulip's other roads. */
  readonly onRemoveRoad: () => void;
}

/**
 * The controls that edit the selected waypoint's tulip, below the roadbook: a button for each
 * road type, from the least to the most important, and one that removes the selected road.
 *
 * With a road selected, a type button changes it to that type, and the button of its type is
 * shown pressed; with none, it adds a road of that type. Only one of the other roads can be
 * removed: the way in and the way out are always there. A button that cannot be used says why
 * in its tooltip.
 */
export function TulipControls({
  tulipEditable,
  selectedRoad,
  selectedRoadType,
  onRoadType,
  onRemoveRoad,
}: TulipControlsProps) {
  const t = useTranslations('tulipControls');
  const noTulip = tulipEditable ? undefined : t('selectWaypointFirst');
  const removeReason =
    noTulip ?? (selectedRoad?.kind === 'road' ? undefined : t('selectRoadFirst'));

  return (
    <Group justify="space-between" wrap="nowrap">
      <Group gap="xs" wrap="nowrap">
        {ROAD_TYPES.map((type) => {
          const name = t(`roadType.${type}`);
          const current = type === selectedRoadType;
          return (
            <IconAction
              key={type}
              label={
                selectedRoad === null
                  ? t('addRoad', { type: name })
                  : t('changeRoad', { type: name })
              }
              icon={ROAD_TYPE_ICONS[type]}
              variant={current ? 'filled' : 'light'}
              aria-pressed={current}
              disabledReason={noTulip}
              onClick={() => {
                onRoadType(type);
              }}
            />
          );
        })}
      </Group>
      <IconAction
        label={t('removeRoad')}
        icon={IconRoadOff}
        disabledReason={removeReason}
        onClick={onRemoveRoad}
      />
    </Group>
  );
}
