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
import type { ReactNode } from 'react';
import { useFormatter, useTranslations } from 'use-intl';

import { type Selection, selectedRoutePoint } from '../selection';
import { ToneAlert } from '../tone-alert';

/** Props of {@link SidePanel}. */
export interface SidePanelProps {
  /** The route, to find what is selected in it. */
  readonly route: Route;
  /** What is selected on the map. */
  readonly selection: Selection;
  /** Called to remove a control point. */
  readonly onRemoveControlPoint: (id: ControlPointId) => void;
  /** Called to clear the selection. */
  readonly onClearSelection: () => void;
  /** Called to mark a point as a waypoint. */
  readonly onSetWaypoint: (at: RoutePointRef) => void;
  /** Called to turn a waypoint back into a plain point. */
  readonly onRemoveWaypoint: (id: WaypointId) => void;
  /** Called when the user has checked a waypoint that needs review. */
  readonly onMarkReviewed: (id: WaypointId) => void;
}

/**
 * The content of the panel beside the map: the details of what is selected, with its
 * actions, or a hint when nothing is. The roadbook and the tulip editor will live here too.
 */
export function SidePanel({
  route,
  selection,
  onRemoveControlPoint,
  onClearSelection,
  onSetWaypoint,
  onRemoveWaypoint,
  onMarkReviewed,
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
          waypointActions={
            <>
              <ReviewNotice waypoint={point.waypoint} onMarkReviewed={onMarkReviewed} />
              <WaypointButton
                waypoint={point.waypoint}
                required={index === 0 || index === controlPoints.length - 1}
                onSet={() => {
                  onSetWaypoint({ kind: 'controlPoint', id: point.id });
                }}
                onRemove={onRemoveWaypoint}
              />
            </>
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
        <WaypointButton
          waypoint={routePoint.waypoint}
          onSet={() => {
            onSetWaypoint({ kind: 'calculated', segment, index });
          }}
          onRemove={onRemoveWaypoint}
        />
      </Stack>
    );
  }

  // Nothing selected, or a point that no longer exists.
  return <Text c="dimmed">{t('hint')}</Text>;
}

/** Props of {@link WaypointButton}. */
interface WaypointButtonProps {
  /** The waypoint on the point, if it is one. */
  readonly waypoint: Waypoint | undefined;
  /** Whether the point must stay a waypoint, as the first and last control points. */
  readonly required?: boolean;
  readonly onSet: () => void;
  readonly onRemove: (id: WaypointId) => void;
}

/**
 * Marks the selected point as a waypoint, or, if it is one, turns it back into a plain
 * point. Filled to make one, outlined to remove one, so the two read differently.
 */
function WaypointButton({ waypoint, required = false, onSet, onRemove }: WaypointButtonProps) {
  const t = useTranslations('sidePanel');
  if (waypoint === undefined) {
    return <Button onClick={onSet}>{t('setWaypoint')}</Button>;
  }
  if (required) {
    // Disabled, with the reason next to it: a disabled button cannot show a tooltip.
    return (
      <Stack gap={4}>
        <Button variant="outline" disabled>
          {t('removeWaypoint')}
        </Button>
        <Text size="sm" c="dimmed">
          {t('endsAreWaypoints')}
        </Text>
      </Stack>
    );
  }
  return (
    <Button
      variant="outline"
      onClick={() => {
        onRemove(waypoint.id);
      }}
    >
      {t('removeWaypoint')}
    </Button>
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
  if (waypoint?.needsReview !== true) return null;
  return (
    <ToneAlert tone="warning" title={t('title')}>
      <Stack gap="xs" align="flex-start">
        <Text size="sm">{t('message')}</Text>
        <Button
          size="xs"
          variant="outline"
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
  /** What can be done with its waypoint: the review notice and the waypoint button. */
  readonly waypointActions: ReactNode;
}

/**
 * Which control point is selected, where it is, what can be done with its waypoint, and a
 * button to remove it.
 */
function ControlPointDetails({
  point,
  number,
  total,
  onRemove,
  onClose,
  waypointActions,
}: ControlPointDetailsProps) {
  const t = useTranslations('sidePanel');

  return (
    <Stack>
      <DetailsHeader title={t('controlPoint', { number, total })} onClose={onClose} />
      <Coordinates position={point.position} />
      {waypointActions}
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
