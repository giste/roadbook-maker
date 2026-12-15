// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Button, CloseButton, Group, Stack, Text, Title } from '@mantine/core';
import type {
  ControlPoint,
  ControlPointId,
  GeoPoint,
  Route,
  RoutePointRef,
  Waypoint,
  WaypointId,
} from '@roadbook-maker/core';
import {
  IconCheck,
  IconFlag,
  IconFlagCheck,
  IconFlagOff,
  IconFlagX,
  IconTrash,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { useFormatter, useTranslations } from 'use-intl';

import { type Selection, selectedRoutePoint } from '../selection';
import { IconAction } from '../icon-action';
import { ToneAlert } from '../tone-alert';

/** Props of {@link SidePanel}. */
export interface SidePanelProps {
  /** The route, to find what is selected in it. */
  readonly route: Route;
  /** What is selected on the map. */
  readonly selection: Selection;
  /** Called to remove a control point. */
  readonly onRemoveControlPoint: (id: ControlPointId) => void;
  /** Called to remove a calculated point, by its segment and its place in that line. */
  readonly onRemoveRoutePoint: (segment: number, index: number) => void;
  /** Called to clear the selection. */
  readonly onClearSelection: () => void;
  /** Called to mark a point as a waypoint. */
  readonly onSetWaypoint: (at: RoutePointRef) => void;
  /** Called to turn a waypoint back into a plain point. */
  readonly onRemoveWaypoint: (id: WaypointId) => void;
  /** Called when the user has checked a waypoint that needs review. */
  readonly onMarkReviewed: (id: WaypointId) => void;
  /** Called to accept a proposed waypoint. */
  readonly onAcceptWaypoint: (id: WaypointId) => void;
}

/**
 * The content of the panel beside the map: the details of what is selected, with its
 * actions, or a hint when nothing is. The roadbook and the tulip editor will live here too.
 */
export function SidePanel({
  route,
  selection,
  onRemoveControlPoint,
  onRemoveRoutePoint,
  onClearSelection,
  onSetWaypoint,
  onRemoveWaypoint,
  onMarkReviewed,
  onAcceptWaypoint,
}: SidePanelProps) {
  const t = useTranslations('sidePanel');
  const { controlPoints } = route;

  if (selection?.kind === 'controlPoint') {
    const index = controlPoints.findIndex((point) => point.id === selection.id);
    const point = controlPoints[index];
    if (point !== undefined) {
      return (
        <ControlPointDetails
          point={point}
          number={index + 1}
          total={controlPoints.length}
          onRemove={() => {
            onRemoveControlPoint(point.id);
          }}
          onClose={onClearSelection}
          reviewNotice={<ReviewNotice waypoint={point.waypoint} onMarkReviewed={onMarkReviewed} />}
          waypointActions={
            <WaypointActions
              waypoint={point.waypoint}
              required={index === 0 || index === controlPoints.length - 1}
              onSet={() => {
                onSetWaypoint({ kind: 'controlPoint', id: point.id });
              }}
              onRemove={onRemoveWaypoint}
              onAccept={onAcceptWaypoint}
            />
          }
        />
      );
    }
  }

  const routePoint = selectedRoutePoint(route, selection);
  if (selection?.kind === 'routePoint' && routePoint !== undefined) {
    const { segment, index } = selection;
    return (
      <Stack>
        {/* Segment i joins control points i + 1 and i + 2, as the markers number them. */}
        <DetailsHeader
          title={t('routePoint', { from: selection.segment + 1, to: selection.segment + 2 })}
          onClose={onClearSelection}
        />
        <Coordinates position={routePoint.position} />
        <ReviewNotice waypoint={routePoint.waypoint} onMarkReviewed={onMarkReviewed} />
        <Group gap="xs">
          <WaypointActions
            waypoint={routePoint.waypoint}
            onSet={() => {
              onSetWaypoint({ kind: 'calculated', segment, index });
            }}
            onRemove={onRemoveWaypoint}
            onAccept={onAcceptWaypoint}
          />
          {/* As for a control point: the secondary role, a routine edit. */}
          <IconAction
            label={t('removeRoutePoint')}
            icon={IconTrash}
            color="secondary"
            onClick={() => {
              onRemoveRoutePoint(segment, index);
            }}
          />
        </Group>
      </Stack>
    );
  }

  // Nothing selected, or a point that no longer exists.
  return <Text c="dimmed">{t('hint')}</Text>;
}

/** Props of {@link WaypointActions}. */
interface WaypointActionsProps {
  /** The waypoint on the point, if it is one. */
  readonly waypoint: Waypoint | undefined;
  /** Whether the point must stay a waypoint, as the first and last control points. */
  readonly required?: boolean;
  readonly onSet: () => void;
  readonly onRemove: (id: WaypointId) => void;
  readonly onAccept: (id: WaypointId) => void;
}

/**
 * The waypoint actions of the selected point. A plain point can become a waypoint, and a
 * waypoint can become a plain point again: one icon button whose icon and label change. A
 * required waypoint cannot be removed, and its tooltip says why. A proposed waypoint has two
 * buttons instead: accept it, or dismiss it (which removes it).
 */
function WaypointActions({
  waypoint,
  required = false,
  onSet,
  onRemove,
  onAccept,
}: WaypointActionsProps) {
  const t = useTranslations('sidePanel');
  if (waypoint === undefined) {
    return <IconAction label={t('setWaypoint')} icon={IconFlag} onClick={onSet} />;
  }
  if (waypoint.status === 'proposed') {
    return (
      <>
        <IconAction
          label={t('proposal.accept')}
          icon={IconFlagCheck}
          onClick={() => {
            onAccept(waypoint.id);
          }}
        />
        <IconAction
          label={t('proposal.dismiss')}
          icon={IconFlagX}
          onClick={() => {
            onRemove(waypoint.id);
          }}
        />
      </>
    );
  }
  return (
    <IconAction
      label={t('removeWaypoint')}
      icon={IconFlagOff}
      disabledReason={required ? t('endsAreWaypoints') : undefined}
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

/** The title of the details of what is selected, with a button to clear the selection. */
function DetailsHeader({ title, onClose }: { title: string; onClose: () => void }) {
  const t = useTranslations('sidePanel');
  return (
    <Group justify="space-between" wrap="nowrap">
      <Title order={2} size="h4">
        {title}
      </Title>
      <CloseButton aria-label={t('clearSelection')} onClick={onClose} />
    </Group>
  );
}

/** A position, in degrees, in the app language. */
function Coordinates({ position }: { position: GeoPoint }) {
  const t = useTranslations('sidePanel');
  const format = useFormatter();
  // Five decimals of a degree are about one metre, as precise as a click on the map.
  const degrees = (value: number) =>
    format.number(value, { minimumFractionDigits: 5, maximumFractionDigits: 5 });
  return (
    <Text>
      {t('latitude')}: {degrees(position.lat)}
      <br />
      {t('longitude')}: {degrees(position.lon)}
    </Text>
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
  /** The notice shown when its waypoint needs review. */
  readonly reviewNotice: ReactNode;
  /** The buttons that make it a waypoint or a plain point. */
  readonly waypointActions: ReactNode;
}

/**
 * Which control point is selected, where it is, and its actions: a row of icon buttons to
 * make it a waypoint or a plain point, and to remove it.
 */
function ControlPointDetails({
  point,
  number,
  total,
  onRemove,
  onClose,
  reviewNotice,
  waypointActions,
}: ControlPointDetailsProps) {
  const t = useTranslations('sidePanel');

  return (
    <Stack>
      <DetailsHeader title={t('controlPoint', { number, total })} onClose={onClose} />
      <Coordinates position={point.position} />
      {reviewNotice}
      <Group gap="xs">
        {waypointActions}
        {/* The secondary role: removing a point is a routine edit, not an error. */}
        <IconAction
          label={t('removeControlPoint')}
          icon={IconTrash}
          color="secondary"
          onClick={onRemove}
        />
      </Group>
    </Stack>
  );
}
