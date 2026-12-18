// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { geoPoint, type GeoPoint } from '@roadbook-maker/core';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../../test/render';
import { RoadbookHeader, type RoadbookHeaderProps } from './roadbook-header';

/** The point at `lat` and `lon`, which must be valid. */
function at(lat: number, lon: number): GeoPoint {
  const result = geoPoint({ lat, lon });
  if (!result.ok) throw new Error('Invalid test point');
  return result.value;
}

/** Props of a header of three waypoints, 12.345 km long, from Madrid to near Toledo. */
const PROPS: RoadbookHeaderProps = {
  waypointCount: 3,
  length: 12345,
  width: 400,
  start: at(40.61058333, -3.71465),
  end: at(39.5, -4.25),
};

describe('RoadbookHeader', () => {
  it('shows a placeholder name, the number of waypoints and the length', () => {
    renderWithProviders(<RoadbookHeader {...PROPS} />);

    expect(screen.getByText('Untitled roadbook')).toBeInTheDocument();
    expect(screen.getByText('3 waypoints')).toBeInTheDocument();
    expect(screen.getByText('12.34 km')).toBeInTheDocument();
  });

  it('shows where the route starts and ends, each named for screen readers', () => {
    renderWithProviders(<RoadbookHeader {...PROPS} />);

    expect(screen.getByText('Start')).toBeInTheDocument();
    expect(screen.getByText("40°36.635'N")).toBeInTheDocument();
    expect(screen.getByText("3°42.879'W")).toBeInTheDocument();
    expect(screen.getByText('End')).toBeInTheDocument();
    expect(screen.getByText("39°30.000'N")).toBeInTheDocument();
    expect(screen.getByText("4°15.000'W")).toBeInTheDocument();
  });

  it('counts a single waypoint in the singular', () => {
    renderWithProviders(<RoadbookHeader {...PROPS} waypointCount={1} />);

    expect(screen.getByText('1 waypoint')).toBeInTheDocument();
  });

  it('says the length is being calculated while it is not known', () => {
    renderWithProviders(<RoadbookHeader {...PROPS} length={undefined} />);

    expect(screen.getByText('Calculating…')).toBeInTheDocument();
  });

  it('shows the texts in Spanish', () => {
    renderWithProviders(<RoadbookHeader {...PROPS} />, {
      locale: 'es',
    });

    expect(screen.getByText('Roadbook sin título')).toBeInTheDocument();
    expect(screen.getByText('12,34 km')).toBeInTheDocument();
  });
});
