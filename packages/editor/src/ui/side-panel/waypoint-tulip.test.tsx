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
    renderWithProviders(<WaypointTulip number={3} waypoint={WAYPOINT} turn={0} width={200} />);
    expect(renderedStage().find('Group')).toHaveLength(0);

    renderWithProviders(
      <WaypointTulip number={4} waypoint={WAYPOINT} turn={0} width={200} onChange={vi.fn()} />,
    );
    expect(renderedStage().find('Group')).toHaveLength(1);
  });
});
