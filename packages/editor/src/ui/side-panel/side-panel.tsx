// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Button, CloseButton, Group, Stack, Text, Title } from '@mantine/core';
import type { ControlPoint, ControlPointId } from '@roadbook-maker/core';
import { useFormatter, useTranslations } from 'use-intl';

import type { Selection } from '../selection';

/** Props of {@link SidePanel}. */
export interface SidePanelProps {
  /** The control points of the route, in order. */
  readonly controlPoints: readonly ControlPoint[];
  /** What is selected on the map. */
  readonly selection: Selection;
  /** Called to remove a control point. */
  readonly onRemoveControlPoint: (id: ControlPointId) => void;
  /** Called to clear the selection. */
  readonly onClearSelection: () => void;
}

/**
 * The content of the panel beside the map: the details of what is selected, with its
 * actions, or a hint when nothing is. The roadbook and the tulip editor will live here too.
 */
export function SidePanel({
  controlPoints,
  selection,
  onRemoveControlPoint,
  onClearSelection,
}: SidePanelProps) {
  const t = useTranslations('sidePanel');
  const index =
    selection?.kind === 'controlPoint'
      ? controlPoints.findIndex((point) => point.id === selection.id)
      : -1;
  const point = controlPoints[index];

  // Nothing selected, or a point that no longer exists.
  if (point === undefined) {
    return <Text c="dimmed">{t('hint')}</Text>;
  }

  return (
    <ControlPointDetails
      point={point}
      number={index + 1}
      total={controlPoints.length}
      onRemove={() => {
        onRemoveControlPoint(point.id);
      }}
      onClose={onClearSelection}
    />
  );
}

/** Props of {@link ControlPointDetails}. */
interface ControlPointDetailsProps {
  readonly point: ControlPoint;
  /** Its place in the route, from 1. */
  readonly number: number;
  /** How many control points the route has. */
  readonly total: number;
  readonly onRemove: () => void;
  readonly onClose: () => void;
}

/** Which control point is selected, where it is, and a button to remove it. */
function ControlPointDetails({
  point,
  number,
  total,
  onRemove,
  onClose,
}: ControlPointDetailsProps) {
  const t = useTranslations('sidePanel');
  const format = useFormatter();
  // Five decimals of a degree are about one metre, as precise as a click on the map.
  const degrees = (value: number) =>
    format.number(value, { minimumFractionDigits: 5, maximumFractionDigits: 5 });

  return (
    <Stack>
      <Group justify="space-between" wrap="nowrap">
        <Title order={2} size="h4">
          {t('controlPoint', { number, total })}
        </Title>
        <CloseButton aria-label={t('clearSelection')} onClick={onClose} />
      </Group>
      <Text>
        {t('latitude')}: {degrees(point.position.lat)}
        <br />
        {t('longitude')}: {degrees(point.position.lon)}
      </Text>
      {/* Filled with the scheme's secondary role and its content color, which Mantine's own
          colors cannot give in both schemes (see the editor README, Theme). On hover, a
          layer of the content color at 8% over the fill, as Material 3 state layers. */}
      <Button
        vars={() => ({
          root: {
            '--button-bg': 'var(--beer-secondary)',
            '--button-hover':
              'color-mix(in srgb, var(--beer-secondary), var(--beer-on-secondary) 8%)',
            '--button-color': 'var(--beer-on-secondary)',
          },
        })}
        onClick={onRemove}
      >
        {t('removeControlPoint')}
      </Button>
    </Stack>
  );
}
