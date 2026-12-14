// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Table, Text, Title, UnstyledButton } from '@mantine/core';
import type { WaypointDetails } from '@roadbook-maker/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { useTranslations } from 'use-intl';

import type { Selection } from '../selection';
import { useFormatDistance } from '../use-format-distance';
import { useFormatTurn } from '../use-format-turn';

/** Props of {@link WaypointList}. */
export interface WaypointListProps {
  /** The waypoints, in route order, with their distances and turns. */
  readonly waypoints: readonly WaypointDetails[];
  /** What is selected on the map, to highlight its row. */
  readonly selection: Selection;
  /** Called with a waypoint when the user picks its row. */
  readonly onSelect: (waypoint: WaypointDetails) => void;
}

/** Whether `waypoint` is the selected point. */
function isSelected({ at, position }: WaypointDetails, selection: Selection): boolean {
  if (selection?.kind === 'controlPoint') {
    return at.kind === 'controlPoint' && at.id === selection.id;
  }
  if (selection?.kind === 'routePoint') {
    // The position too: the indexes of a selection made before the route changed may now
    // point at another point.
    return (
      at.kind === 'calculated' &&
      at.segment === selection.segment &&
      at.index === selection.index &&
      position.lon === selection.position.lon &&
      position.lat === selection.position.lat
    );
  }
  return false;
}

/**
 * The waypoints of the route in a table, numbered in route order, with the distance from the
 * start (total) and from the previous waypoint, and the turn, or "Calculating…" while a
 * segment they depend on is being routed. Proposed waypoints are dimmed, and those that need review have a
 * warning icon. The selected one is highlighted. Clicking a row, or its number button with
 * the keyboard, calls `onSelect`. Nothing is shown with no waypoints.
 */
export function WaypointList({ waypoints, selection, onSelect }: WaypointListProps) {
  const t = useTranslations('waypointList');
  const formatDistance = useFormatDistance();
  const formatTurn = useFormatTurn();
  if (waypoints.length === 0) return null;

  const distance = (metres: number | undefined) =>
    metres === undefined ? t('calculating') : formatDistance(metres);

  return (
    <>
      <Title order={2} size="h4">
        {t('title')}
      </Title>
      {/* The column titles stay visible while the list scrolls. */}
      <Table highlightOnHover stickyHeader>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>#</Table.Th>
            <Table.Th ta="right">{t('total')}</Table.Th>
            <Table.Th ta="right">{t('fromPrevious')}</Table.Th>
            <Table.Th ta="right">{t('turn')}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {waypoints.map((entry, i) => {
            const { waypoint, total, fromPrevious, turn } = entry;
            const number = i + 1;
            const selected = isSelected(entry, selection);
            return (
              <Table.Tr
                key={waypoint.id}
                aria-selected={selected}
                bg={selected ? 'var(--mantine-primary-color-light)' : undefined}
                c={waypoint.status === 'proposed' ? 'dimmed' : undefined}
                style={{ cursor: 'pointer' }}
                onClick={() => {
                  onSelect(entry);
                }}
              >
                <Table.Td>
                  {/* The row is clicked with the mouse; this button reaches it by keyboard.
                      The row's click handles it, so the button's own click does nothing. */}
                  <UnstyledButton aria-label={t('select', { number })} c="inherit">
                    {number}
                  </UnstyledButton>
                  {waypoint.status === 'needsReview' && (
                    <Text
                      component="span"
                      c="secondary"
                      ml="xs"
                      role="img"
                      aria-label={t('needsReview')}
                    >
                      <IconAlertTriangle size="1em" aria-hidden />
                    </Text>
                  )}
                </Table.Td>
                <Table.Td ta="right">{distance(total)}</Table.Td>
                <Table.Td ta="right">{distance(fromPrevious)}</Table.Td>
                <Table.Td ta="right">
                  {turn === undefined ? t('calculating') : formatTurn(turn)}
                </Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </>
  );
}
