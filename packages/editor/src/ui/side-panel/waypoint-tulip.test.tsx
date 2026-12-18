// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../../test/render';
import { WaypointTulip } from './waypoint-tulip';

describe('WaypointTulip', () => {
  it('draws the tulip of the waypoint, named by its number', () => {
    renderWithProviders(<WaypointTulip number={3} turn={90} width={300} />);

    const tulip = screen.getByRole('img', { name: 'Tulip of waypoint 3' });
    expect(tulip.querySelector('canvas')).toBeInTheDocument();
  });

  it('says the tulip is being calculated while the turn is not known', () => {
    renderWithProviders(<WaypointTulip number={3} turn={undefined} width={300} />);

    expect(screen.getByText('Calculating…')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
