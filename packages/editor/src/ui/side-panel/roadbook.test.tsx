// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  controlPointId,
  createWaypoint,
  defaultTulip,
  geoPoint,
  type GeoPoint,
  waypointId,
  type WaypointDetails,
} from '@roadbook-maker/core';
import { act, fireEvent, screen, within } from '@testing-library/react';
import Konva from 'konva';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../test/render';
import type { Selection } from '../selection';
import { Roadbook } from './roadbook';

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

/** Renders the roadbook of WAYPOINTS with `selection`, and returns its callbacks. */
function renderRoadbook(selection: Selection = null, locale: 'en' | 'es' = 'en') {
  const onSelect = vi.fn();
  const onZoomIn = vi.fn();
  const onTulipChange = vi.fn();
  const onSelectRoad = vi.fn();
  renderWithProviders(
    <Roadbook
      waypoints={WAYPOINTS}
      selection={selection}
      width={539}
      shortDistance={250}
      onSelect={onSelect}
      onZoomIn={onZoomIn}
      selectedRoad={{ kind: 'roadOut' }}
      onSelectRoad={onSelectRoad}
      selectedHandle={null}
      onSelectHandle={vi.fn()}
      onTulipChange={onTulipChange}
    />,
    { locale },
  );
  return { onSelect, onZoomIn, onSelectRoad, onTulipChange };
}

/** The rows of the roadbook, one per waypoint. */
function rows(): HTMLElement[] {
  return screen.getAllByRole('row');
}

/** The row of the waypoint numbered `number`. */
function row(number: number): HTMLElement {
  const found = rows()[number - 1];
  if (found === undefined) throw new Error(`No row ${String(number)}`);
  return found;
}

describe('Roadbook', () => {
  it('has a row per waypoint, in order, with its distances, tulip and notes', () => {
    renderRoadbook();

    expect(screen.getByRole('table', { name: 'Roadbook' })).toBeInTheDocument();
    expect(rows().map((r) => within(r).getAllByRole('cell').length)).toEqual([3, 3, 3]);
    expect(row(2)).toHaveTextContent('Total 1.23');
    expect(row(2)).toHaveTextContent('From previous 1.23');
    expect(within(row(2)).getByRole('img', { name: 'Tulip of waypoint 2' })).toBeInTheDocument();
  });

  it('keeps Roadbook Navigator proportions: a square, then two canvases', () => {
    // 539 pixels: 4 for the lines, and 1 per canvas unit (135 + 200 + 200).
    renderRoadbook();

    const tulip = within(row(1)).getByRole('img', { name: 'Tulip of waypoint 1' });
    expect(tulip.querySelector('canvas')).toHaveStyle({ width: '200px', height: '135px' });
  });

  it('says what is being calculated while a segment is routed', () => {
    renderRoadbook();

    expect(within(row(3)).getAllByText('Calculating…')).toHaveLength(2);
  });

  it('formats the distances in the app language', () => {
    renderRoadbook(null, 'es');

    expect(row(2)).toHaveTextContent('Desde el anterior 1,23');
  });

  it('marks a waypoint that needs review', () => {
    renderRoadbook();

    expect(within(row(2)).getByRole('img', { name: 'Needs review' })).toBeInTheDocument();
  });

  it('highlights the selected control point or calculated point', () => {
    renderRoadbook({ at: MIDDLE.at, position: MIDDLE.position });

    expect(rows().map((r) => r.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false']);
  });

  it('highlights nothing for a calculated point that is no longer there', () => {
    renderRoadbook({ at: MIDDLE.at, position: START.position });

    expect(screen.queryByRole('row', { selected: true })).not.toBeInTheDocument();
  });

  it('calls onSelect with the waypoint whose row is clicked', () => {
    const { onSelect, onZoomIn } = renderRoadbook();

    fireEvent.click(screen.getByRole('button', { name: 'Select waypoint 2' }));

    expect(onSelect).toHaveBeenCalledExactlyOnceWith(MIDDLE);
    expect(onZoomIn).not.toHaveBeenCalled();
  });

  it('calls onZoomIn with the waypoint whose row is double-clicked', () => {
    const { onZoomIn } = renderRoadbook();

    fireEvent.doubleClick(screen.getByRole('button', { name: 'Select waypoint 3' }));

    expect(onZoomIn).toHaveBeenCalledExactlyOnceWith(PROPOSED);
  });

  it('lets only the selected row edit its tulip, and gives the edit with its waypoint', () => {
    const { onTulipChange } = renderRoadbook({ at: MIDDLE.at, position: MIDDLE.position });

    // The grab points are Konva groups: only the selected row's tulip has one.
    const grabs = Konva.stages.flatMap((stage) => stage.find<Konva.Group>('Group'));
    expect(grabs).toHaveLength(1);
    act(() => {
      grabs[0]?.position({ x: 160, y: 85 });
      grabs[0]?.fire('dragend');
    });

    expect(onTulipChange).toHaveBeenCalledExactlyOnceWith(MIDDLE, defaultTulip(90));
  });

  it('shows the selected road only in the selected row, and says which road is tapped there', () => {
    const { onSelectRoad } = renderRoadbook({ at: MIDDLE.at, position: MIDDLE.position });

    // One stage per tulip drawn, in order (the third is still being routed): only the
    // selected row's has a halo, and listens to taps.
    const halos = Konva.stages.map((stage) => stage.find('.halo').length);
    expect(halos).toEqual([0, 1]);
    const roadOut = Konva.stages[1]?.find<Konva.Line>('Line').filter((line) => line.listening());
    roadOut?.[0]?.fire('click');

    expect(onSelectRoad).toHaveBeenCalledExactlyOnceWith({ kind: 'roadOut' });
  });

  it('shows nothing with no waypoints', () => {
    renderWithProviders(
      <Roadbook
        waypoints={[]}
        selection={null}
        width={539}
        shortDistance={250}
        onSelect={vi.fn()}
        onZoomIn={vi.fn()}
        selectedRoad={null}
        onSelectRoad={vi.fn()}
        selectedHandle={null}
        onSelectHandle={vi.fn()}
        onTulipChange={vi.fn()}
      />,
    );

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
