// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Table } from '@mantine/core';
import {
  comesSoonAfterPrevious,
  TULIP_CANVAS,
  type Tulip,
  type WaypointDetails,
} from '@roadbook-maker/core';
import type { RoadRef } from '@roadbook-maker/tulip-editor';
import { useTranslations } from 'use-intl';

import { isSelected, type Selection } from '../selection';
import { DistanceSection } from './distance-section';
import { RoadbookHeader } from './roadbook-header';
import { WaypointTulip } from './waypoint-tulip';

/**
 * The width of a row in canvas units, as in Roadbook Navigator: the distance section is a
 * square as high as the row, and the tulip and the notes are a canvas each.
 */
const ROW_UNITS = TULIP_CANVAS.height + 2 * TULIP_CANVAS.width;

/** The lines across a row, in pixels: its two sides and the two between its sections. */
const ROW_LINES = 4;

/** Props of {@link Roadbook}. */
export interface RoadbookProps {
  /** The waypoints, in route order, with their distances and turns. */
  readonly waypoints: readonly WaypointDetails[];
  /** What is selected on the map, to highlight its row. */
  readonly selection: Selection;
  /** The width of the roadbook, in pixels. Its rows keep Roadbook Navigator's proportions. */
  readonly width: number;
  /**
   * The distance from the previous waypoint, in metres, up to which a waypoint's distances are
   * highlighted: the user's short distance setting.
   */
  readonly shortDistance: number;
  /** Called with a waypoint when the user picks its row. */
  readonly onSelect: (waypoint: WaypointDetails) => void;
  /** Called with a waypoint when the user double-clicks its row, to see it closer. */
  readonly onZoomIn: (waypoint: WaypointDetails) => void;
  /** The road selected in the selected row's tulip, or null for none. */
  readonly selectedRoad: RoadRef | null;
  /** Called with the road the user selects in the selected row's tulip, or null for none. */
  readonly onSelectRoad: (road: RoadRef | null) => void;
  /** The handle selected in that road, by its index, or null for none. */
  readonly selectedHandle: number | null;
  /** Called with the handle the user selects in that road, or null for none. */
  readonly onSelectHandle: (handle: number | null) => void;
  /** Called with a waypoint and its edited tulip when the user edits it in its row. */
  readonly onTulipChange: (waypoint: WaypointDetails, tulip: Tulip) => void;
}

/**
 * The roadbook: its header (see {@link RoadbookHeader}), then a row per waypoint, in route
 * order, with its distance section (see {@link DistanceSection}), its tulip and its notes, which
 * are empty for now. Only the selected row's tulip can be edited, so the others cannot be
 * changed by accident. The distances of a waypoint no farther than `shortDistance` from the previous
 * one are highlighted. Proposed waypoints are dimmed, and the selected one is highlighted.
 * Clicking a row, or its number button with the keyboard, calls `onSelect`; double-clicking a
 * row also calls `onZoomIn`, after the two clicks it starts with. Nothing is shown with no
 * waypoints.
 */
export function Roadbook({
  waypoints,
  selection,
  width,
  shortDistance,
  onSelect,
  onZoomIn,
  selectedRoad,
  onSelectRoad,
  selectedHandle,
  onSelectHandle,
  onTulipChange,
}: RoadbookProps) {
  const t = useTranslations('roadbook');
  const first = waypoints[0];
  const last = waypoints.at(-1);
  if (first === undefined || last === undefined) return null;

  // Each canvas unit of the row, in pixels, after its lines.
  const scale = (width - ROW_LINES) / ROW_UNITS;
  const canvasWidth = TULIP_CANVAS.width * scale;
  const rowHeight = TULIP_CANVAS.height * scale;

  return (
    <>
      <RoadbookHeader
        waypointCount={waypoints.length}
        length={last.total}
        width={width}
        start={first.position}
        end={last.position}
      />
      {/* The lines between rows and sections are the roadbook's, in the text colour. */}
      <Table
        aria-label={t('title')}
        w={width}
        layout="fixed"
        withTableBorder
        withColumnBorders
        borderColor="var(--mantine-color-text)"
        highlightOnHover
      >
        <Table.Tbody>
          {waypoints.map((entry, i) => {
            const { waypoint, total, fromPrevious, turn } = entry;
            const number = i + 1;
            const selected = isSelected(selection, entry.at, entry.position);
            return (
              <Table.Tr
                key={waypoint.id}
                aria-selected={selected}
                bg={selected ? 'var(--mantine-primary-color-light)' : undefined}
                opacity={waypoint.status === 'proposed' ? 0.5 : undefined}
                style={{ cursor: 'pointer' }}
                onClick={() => {
                  onSelect(entry);
                }}
                onDoubleClick={() => {
                  onZoomIn(entry);
                }}
              >
                <Table.Td w={rowHeight} h={rowHeight} p={0}>
                  <DistanceSection
                    size={rowHeight}
                    number={number}
                    total={total}
                    fromPrevious={fromPrevious}
                    needsReview={waypoint.status === 'needsReview'}
                    comesSoon={comesSoonAfterPrevious(fromPrevious, shortDistance)}
                  />
                </Table.Td>
                <Table.Td w={canvasWidth} p={0}>
                  <WaypointTulip
                    number={number}
                    waypoint={waypoint}
                    turn={turn}
                    width={canvasWidth}
                    selectedRoad={selected ? selectedRoad : null}
                    onSelectRoad={selected ? onSelectRoad : undefined}
                    selectedHandle={selected ? selectedHandle : null}
                    onSelectHandle={selected ? onSelectHandle : undefined}
                    onChange={
                      selected
                        ? (tulip) => {
                            onTulipChange(entry, tulip);
                          }
                        : undefined
                    }
                  />
                </Table.Td>
                {/* The notes come later. */}
                <Table.Td w={canvasWidth} p={0} />
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </>
  );
}
