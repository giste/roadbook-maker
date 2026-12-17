// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Button, Group, Stack, Text } from '@mantine/core';
import type { Route, RoutePointRef, Waypoint, WaypointId } from '@roadbook-maker/core';
import {
  IconCheck,
  IconFlag,
  IconFlagCheck,
  IconFlagOff,
  IconFlagX,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { useTranslations } from 'use-intl';

import { type Selection, selectedPoint } from '../selection';
import { IconAction } from '../icon-action';
import { ToneAlert } from '../tone-alert';

/** Props of {@link SidePanel}. */
export interface SidePanelProps {
  /** The route, to find what is selected in it. */
  readonly route: Route;
  /** What is selected on the map. */
  readonly selection: Selection;
  /** Called to remove a point, a control point or a calculated one. */
  readonly onRemovePoint: (at: RoutePointRef) => void;
  /** Called to clear the selection. */
  readonly onClearSelection: () => void;
  /** Called to mark a point as a waypoint. */
  readonly onSetWaypoint: (at: RoutePointRef) => void;
  /** Called to turn a waypoint back into a plain point, or to dismiss a proposed one. */
  readonly onRemoveWaypoint: (id: WaypointId) => void;
  /** Called when the user has checked a waypoint that needs review. */
  readonly onMarkReviewed: (id: WaypointId) => void;
  /** Called to accept a proposed waypoint. */
  readonly onAcceptWaypoint: (id: WaypointId) => void;
}

/**
 * The content of the panel beside the map: a toolbar with the actions on the selected point,
 * always shown, so what is below it never moves. Each button keeps its place; those that
 * cannot be used now are disabled, and their tooltip says why. What is selected is shown on
 * the map, not here. The tulip editor will live in this panel too.
 */
export function SidePanel({
  route,
  selection,
  onRemovePoint,
  onClearSelection,
  onSetWaypoint,
  onRemoveWaypoint,
  onMarkReviewed,
  onAcceptWaypoint,
}: SidePanelProps) {
  const t = useTranslations('sidePanel');
  const point = selectedPoint(route, selection);
  // A selected point that no longer exists counts as nothing selected.
  const at = point === undefined ? undefined : selection?.at;
  const noSelection = at === undefined ? t('selectPointFirst') : undefined;
  const waypoint = point?.waypoint;

  // The first and last control points are always waypoints: theirs cannot be removed.
  const { controlPoints } = route;
  const required =
    waypoint !== undefined &&
    at?.offset === 0 &&
    (at.control === controlPoints[0]?.id || at.control === controlPoints.at(-1)?.id);

  return (
    <Stack>
      <Group justify="space-between" wrap="nowrap">
        <Group gap="xs" wrap="nowrap">
          <WaypointToggle
            waypoint={waypoint}
            disabledReason={noSelection ?? (required ? t('endsAreWaypoints') : undefined)}
            onSet={() => {
              if (at !== undefined) onSetWaypoint(at);
            }}
            onRemove={onRemoveWaypoint}
          />
          <IconAction
            label={t('proposal.accept')}
            icon={IconFlagCheck}
            disabledReason={
              noSelection ?? (waypoint?.status === 'proposed' ? undefined : t('proposal.none'))
            }
            onClick={() => {
              if (waypoint !== undefined) onAcceptWaypoint(waypoint.id);
            }}
          />
          {/* The secondary role: removing a point is a routine edit, not an error. */}
          <IconAction
            label={t('removePoint')}
            icon={IconTrash}
            color="secondary"
            disabledReason={noSelection}
            onClick={() => {
              if (at !== undefined) onRemovePoint(at);
            }}
          />
        </Group>
        <IconAction
          label={t('clearSelection')}
          icon={IconX}
          variant="subtle"
          disabledReason={noSelection}
          onClick={onClearSelection}
        />
      </Group>
      <ReviewNotice waypoint={waypoint} onMarkReviewed={onMarkReviewed} />
    </Stack>
  );
}

/** Props of {@link WaypointToggle}. */
interface WaypointToggleProps {
  /** The waypoint on the selected point, if it is one. */
  readonly waypoint: Waypoint | undefined;
  /** Why the button cannot be used now, if it cannot. */
  readonly disabledReason: string | undefined;
  readonly onSet: () => void;
  readonly onRemove: (id: WaypointId) => void;
}

/**
 * One icon button whose icon and label change with the point: Make waypoint on a plain
 * point, Dismiss waypoint on a proposed one, and Remove waypoint on any other waypoint.
 * Dismissing a proposal removes it, as removing any waypoint does.
 */
function WaypointToggle({ waypoint, disabledReason, onSet, onRemove }: WaypointToggleProps) {
  const t = useTranslations('sidePanel');
  if (waypoint === undefined) {
    return (
      <IconAction
        label={t('setWaypoint')}
        icon={IconFlag}
        disabledReason={disabledReason}
        onClick={onSet}
      />
    );
  }
  const proposed = waypoint.status === 'proposed';
  return (
    <IconAction
      label={proposed ? t('proposal.dismiss') : t('removeWaypoint')}
      icon={proposed ? IconFlagX : IconFlagOff}
      disabledReason={disabledReason}
      onClick={() => {
        onRemove(waypoint.id);
      }}
    />
  );
}

/** Props of {@link ReviewNotice}. */
interface ReviewNoticeProps {
  /** The waypoint on the point, if it is one. */
  readonly waypoint: Waypoint | undefined;
  readonly onMarkReviewed: (id: WaypointId) => void;
}

/**
 * Says that the waypoint needs review, because its point moved, with a button to mark it
 * as reviewed. Shows nothing for a plain point or a waypoint that needs no review.
 */
function ReviewNotice({ waypoint, onMarkReviewed }: ReviewNoticeProps) {
  const t = useTranslations('sidePanel.review');
  if (waypoint?.status !== 'needsReview') return null;
  return (
    <ToneAlert tone="warning" title={t('title')}>
      <Stack gap="xs" align="flex-start">
        <Text size="sm">{t('message')}</Text>
        {/* The action of the alert, in its role (editor README, Buttons). */}
        <Button
          size="compact-sm"
          color="secondary"
          leftSection={<IconCheck size={16} />}
          onClick={() => {
            onMarkReviewed(waypoint.id);
          }}
        >
          {t('markReviewed')}
        </Button>
      </Stack>
    </ToneAlert>
  );
}
