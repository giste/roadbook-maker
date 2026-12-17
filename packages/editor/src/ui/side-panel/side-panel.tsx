// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Group } from '@mantine/core';
import type { Route, RoutePointRef, Waypoint, WaypointId } from '@roadbook-maker/core';
import {
  IconEyeCheck,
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
  /** Called when the user has checked a waypoint that moved, and so needs review. */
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
        <IconAction
          label={t('markReviewed')}
          icon={IconEyeCheck}
          disabledReason={
            noSelection ?? (waypoint?.status === 'needsReview' ? undefined : t('nothingToReview'))
          }
          onClick={() => {
            if (waypoint !== undefined) onMarkReviewed(waypoint.id);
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
