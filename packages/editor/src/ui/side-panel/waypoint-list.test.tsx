// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  controlPointId,
  createWaypoint,
  geoPoint,
  type GeoPoint,
  waypointId,
  type WaypointDetails,
} from '@roadbook-maker/core';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../test/render';
import type { Selection } from '../selection';
import { WaypointList } from './waypoint-list';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const START: WaypointDetails = {
  waypoint: createWaypoint(waypointId('start'), { automatic: true }),
  at: { control: controlPointId('a'), offset: 0 },
  position: at(-3.7, 40.4),
  fromPrevious: 0,
  total: 0,
  turn: 0,
  inBearing: undefined,
  outBearing: 45,
};
const MIDDLE: WaypointDetails = {
  waypoint: createWaypoint(waypointId('middle'), { status: 'needsReview' }),
  at: { control: controlPointId('a'), offset: 3 },
  position: at(-3.65, 40.45),
  fromPrevious: 1234,
  total: 1234,
  turn: 90,
  inBearing: 45,
  outBearing: 135,
};
const PROPOSED: WaypointDetails = {
  waypoint: createWaypoint(waypointId('proposed'), { status: 'proposed' }),
  at: { control: controlPointId('b'), offset: 2 },
  position: at(-3.6, 40.5),
  fromPrevious: 2000,
  total: undefined,
  turn: undefined,
  inBearing: 135,
  outBearing: undefined,
};
const WAYPOINTS = [START, MIDDLE, PROPOSED];

/** Renders the list of WAYPOINTS with `selection`, and returns its callbacks. */
function renderList(selection: Selection = null, locale: 'en' | 'es' = 'en') {
  const onSelect = vi.fn();
  const onZoomIn = vi.fn();
  renderWithProviders(
    <WaypointList
      waypoints={WAYPOINTS}
      selection={selection}
      onSelect={onSelect}
      onZoomIn={onZoomIn}
    />,
    { locale },
  );
  return { onSelect, onZoomIn };
}

/** The texts of the cells of each body row. */
function rowTexts(): string[][] {
  const [, ...bodyRows] = screen.getAllByRole('row');
  return bodyRows.map((row) =>
    within(row)
      .getAllByRole('cell')
      .map((cell) => cell.textContent),
  );
}

describe('WaypointList', () => {
  it('lists the waypoints in order, with their total, distance from the previous one and turn', () => {
    renderList();

    expect(screen.getByRole('heading', { name: 'Waypoints' })).toBeInTheDocument();
    expect(rowTexts()).toEqual([
      ['1', '0.00 km', '0.00 km', '0°'],
      ['2', '1.23 km', '1.23 km', '+90°'],
      ['3', 'Calculating…', '2.00 km', 'Calculating…'],
    ]);
  });

  it('formats the distances in the app language', () => {
    renderList(null, 'es');

    expect(rowTexts()[1]).toEqual(['2', '1,23 km', '1,23 km', '+90°']);
    expect(screen.getByRole('columnheader', { name: 'Desde el anterior' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Giro' })).toBeInTheDocument();
  });

  it('marks a waypoint that needs review', () => {
    renderList();

    const [, middleRow] = screen.getAllByRole('row').slice(1);
    if (middleRow === undefined) throw new Error('No second row');
    expect(within(middleRow).getByRole('img', { name: 'Needs review' })).toBeInTheDocument();
  });

  it('highlights the selected control point or calculated point', () => {
    renderList({ at: MIDDLE.at, position: MIDDLE.position });

    const selected = screen
      .getAllByRole('row')
      .slice(1)
      .map((row) => row.getAttribute('aria-selected'));
    expect(selected).toEqual(['false', 'true', 'false']);
  });

  it('highlights nothing for a calculated point that is no longer there', () => {
    renderList({ at: MIDDLE.at, position: START.position });

    expect(screen.queryByRole('row', { selected: true })).not.toBeInTheDocument();
  });

  it('calls onSelect with the waypoint whose row is clicked', () => {
    const { onSelect, onZoomIn } = renderList();

    fireEvent.click(screen.getByRole('button', { name: 'Select waypoint 2' }));

    expect(onSelect).toHaveBeenCalledExactlyOnceWith(MIDDLE);
    expect(onZoomIn).not.toHaveBeenCalled();
  });

  it('calls onZoomIn with the waypoint whose row is double-clicked', () => {
    const { onZoomIn } = renderList();

    fireEvent.doubleClick(screen.getByRole('button', { name: 'Select waypoint 3' }));

    expect(onZoomIn).toHaveBeenCalledExactlyOnceWith(PROPOSED);
  });

  it('shows nothing with no waypoints', () => {
    renderWithProviders(
      <WaypointList waypoints={[]} selection={null} onSelect={vi.fn()} onZoomIn={vi.fn()} />,
    );

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
