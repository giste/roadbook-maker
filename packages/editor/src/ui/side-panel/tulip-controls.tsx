// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { ActionIcon, Group } from '@mantine/core';
import { ROAD_TYPES, type RoadRef, type RoadType } from '@roadbook-maker/core';
import { RoadTypeIcon } from '@roadbook-maker/tulip-editor';
import { IconTrash, IconVectorSpline } from '@tabler/icons-react';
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
  /** The handle selected in that road, by its index, or null for none. */
  readonly selectedHandle: number | null;
  /** The type of the selected road, or undefined with none. */
  readonly selectedRoadType: RoadType | undefined;
  /**
   * Called with the road type the user picks: the selected road becomes of that type, or, with
   * none selected, a road of that type is added.
   */
  readonly onRoadType: (type: RoadType) => void;
  /** Called when the user adds a bend point, a handle, to the selected road. */
  readonly onAddPoint: () => void;
  /** Called when the user removes what is selected: the selected bend point, or the selected road. */
  readonly onRemove: () => void;
}

/**
 * The controls that edit the selected waypoint's tulip, below the roadbook, in groups: a button
 * for each road type, from the least to the most important; one that adds a bend point (a
 * handle) to the selected road, which the user then drags where it should bend; and, apart on
 * the right, one that removes what is selected.
 *
 * With a road selected, a type button changes it to that type, and the button of its type is
 * shown pressed; with none, it adds a road of that type. The remove button removes the selected
 * bend point or, with none, the selected road, and its name says which. Bend points are not
 * called points, as the route's points are. Only one of the other roads
 * can be removed: the way in and the way out are always there. A button that cannot be used
 * says why in its tooltip.
 */
export function TulipControls({
  tulipEditable,
  selectedRoad,
  selectedHandle,
  selectedRoadType,
  onRoadType,
  onAddPoint,
  onRemove,
}: TulipControlsProps) {
  const t = useTranslations('tulipControls');
  const noTulip = tulipEditable ? undefined : t('selectWaypointFirst');
  const addPointReason = noTulip ?? (selectedRoad === null ? t('selectRoadFirst') : undefined);
  const removeLabel =
    selectedHandle !== null
      ? t('removeBendPoint')
      : selectedRoad !== null
        ? t('removeRoad')
        : t('removeFromTulip');
  const removeReason =
    noTulip ??
    (selectedRoad === null
      ? t('selectSomethingFirst')
      : selectedHandle === null && selectedRoad.kind === 'roadOut'
        ? t('trackCannotBeRemoved')
        : undefined);

  return (
    <Group justify="space-between" wrap="nowrap">
      <Group wrap="nowrap">
        <ActionIcon.Group role="group" aria-label={t('roadTypes')}>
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
        </ActionIcon.Group>
        <IconAction
          label={t('addBendPoint')}
          icon={IconVectorSpline}
          disabledReason={addPointReason}
          onClick={onAddPoint}
        />
      </Group>
      <IconAction
        label={removeLabel}
        icon={IconTrash}
        disabledReason={removeReason}
        onClick={onRemove}
      />
    </Group>
  );
}
