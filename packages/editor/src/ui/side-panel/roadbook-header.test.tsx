// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../../test/render';
import { RoadbookHeader } from './roadbook-header';

describe('RoadbookHeader', () => {
  it('shows a placeholder name, the number of waypoints and the length', () => {
    renderWithProviders(<RoadbookHeader waypointCount={3} length={12345} width={400} />);

    expect(screen.getByText('Untitled roadbook')).toBeInTheDocument();
    expect(screen.getByText('3 waypoints')).toBeInTheDocument();
    expect(screen.getByText('12.34 km')).toBeInTheDocument();
  });

  it('counts a single waypoint in the singular', () => {
    renderWithProviders(<RoadbookHeader waypointCount={1} length={0} width={400} />);

    expect(screen.getByText('1 waypoint')).toBeInTheDocument();
  });

  it('says the length is being calculated while it is not known', () => {
    renderWithProviders(<RoadbookHeader waypointCount={3} length={undefined} width={400} />);

    expect(screen.getByText('Calculating…')).toBeInTheDocument();
  });

  it('shows the texts in Spanish', () => {
    renderWithProviders(<RoadbookHeader waypointCount={3} length={12345} width={400} />, {
      locale: 'es',
    });

    expect(screen.getByText('Roadbook sin título')).toBeInTheDocument();
    expect(screen.getByText('12,34 km')).toBeInTheDocument();
  });
});
