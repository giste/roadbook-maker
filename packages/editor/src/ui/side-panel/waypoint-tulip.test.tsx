// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { createWaypoint, defaultTulip, waypointId } from '@roadbook-maker/core';
import { screen } from '@testing-library/react';
import Konva from 'konva';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../test/render';
import { WaypointTulip } from './waypoint-tulip';

const WAYPOINT = createWaypoint(waypointId('w1'));

/** The Konva stage that the last render made. */
function renderedStage(): Konva.Stage {
  const stage = Konva.stages.at(-1);
  if (stage === undefined) throw new Error('No Konva stage was rendered');
  return stage;
}

/** The points of the way out on the stage: the last road, drawn before its arrow head. */
function roadOutPoints(): number[] | undefined {
  const roads = renderedStage()
    .find<Konva.Line>('Line')
    .filter((line) => !line.closed());
  return roads.at(-1)?.points();
}

describe('WaypointTulip', () => {
  it('draws the tulip of the waypoint, named by its number', () => {
    renderWithProviders(<WaypointTulip number={3} waypoint={WAYPOINT} turn={90} width={300} />);

    const tulip = screen.getByRole('img', { name: 'Tulip of waypoint 3' });
    expect(tulip.querySelector('canvas')).toBeInTheDocument();
  });

  it('says the tulip is being calculated while the turn is not known', () => {
    renderWithProviders(
      <WaypointTulip number={3} waypoint={WAYPOINT} turn={undefined} width={300} />,
    );

    expect(screen.getByText('Calculating…')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('draws the tulip the user drew instead of the default one', () => {
    // Drawn for a right turn, but the turn is now straight on: the drawn tulip stays.
    const waypoint = { ...WAYPOINT, tulip: defaultTulip(90) };

    renderWithProviders(<WaypointTulip number={3} waypoint={waypoint} turn={0} width={200} />);

    expect(roadOutPoints()).toEqual([100, 85, 160, 85]);
  });

  it('is read-only without onChange, and can be edited with it', () => {
    renderWithProviders(
      <WaypointTulip
        number={3}
        waypoint={WAYPOINT}
        turn={0}
        width={200}
        selectedRoad={{ kind: 'roadOut' }}
      />,
    );
    expect(renderedStage().find('Group')).toHaveLength(0);

    renderWithProviders(
      <WaypointTulip
        number={4}
        waypoint={WAYPOINT}
        turn={0}
        width={200}
        selectedRoad={{ kind: 'roadOut' }}
        onChange={vi.fn()}
      />,
    );
    // The way out's end, straight up from the junction, in canvas units.
    expect(
      renderedStage()
        .find('Group')
        .map((grab) => grab.position()),
    ).toEqual([{ x: 100, y: 25 }]);
  });

  it('gives the road the user taps to onSelectRoad', () => {
    const waypoint = {
      ...WAYPOINT,
      tulip: {
        ...defaultTulip(0),
        roads: [{ end: { x: -60, y: 0 }, type: 'track' as const, handles: [] }],
      },
    };
    const onSelectRoad = vi.fn();
    renderWithProviders(
      <WaypointTulip
        number={4}
        waypoint={waypoint}
        turn={0}
        width={200}
        selectedRoad={null}
        onSelectRoad={onSelectRoad}
        onChange={vi.fn()}
      />,
    );

    // Lines: the junction mark, then the side road.
    renderedStage().find<Konva.Line>('Line')[1]?.fire('click');

    expect(onSelectRoad).toHaveBeenCalledExactlyOnceWith({ kind: 'road', index: 0 });
  });

  it('shows the selected handle, and gives the handle the user taps to onSelectHandle', () => {
    const waypoint = {
      ...WAYPOINT,
      tulip: {
        ...defaultTulip(0),
        roads: [{ end: { x: -60, y: 0 }, type: 'track' as const, handles: [{ x: -30, y: -10 }] }],
      },
    };
    const onSelectHandle = vi.fn();
    renderWithProviders(
      <WaypointTulip
        number={4}
        waypoint={waypoint}
        turn={0}
        width={200}
        selectedRoad={{ kind: 'road', index: 0 }}
        onSelectRoad={vi.fn()}
        selectedHandle={0}
        onSelectHandle={onSelectHandle}
        onChange={vi.fn()}
      />,
    );
    // Grab points: the start and the end of the road, then its handle.
    const handle = renderedStage().find<Konva.Group>('Group')[2];

    handle?.fire('click');

    expect(handle?.find('.selected-ring')).toHaveLength(1);
    expect(onSelectHandle).toHaveBeenCalledExactlyOnceWith(0);
  });

  it('draws the centre line of a dual carriageway in the ink, half see-through', () => {
    const waypoint = {
      ...WAYPOINT,
      tulip: {
        ...defaultTulip(0),
        roads: [{ end: { x: -60, y: 0 }, type: 'dualCarriageway' as const, handles: [] }],
      },
    };
    renderWithProviders(<WaypointTulip number={4} waypoint={waypoint} turn={0} width={200} />);

    // Lines: the junction mark, then the dual carriageway's centre line and its outline.
    const [, centre, outline] = renderedStage().find<Konva.Line>('Line');
    expect(centre?.stroke()).toMatch(/^rgba\(.*, 0\.5\)$/);
    expect(outline?.stroke()).not.toBe(centre?.stroke());
  });
});
