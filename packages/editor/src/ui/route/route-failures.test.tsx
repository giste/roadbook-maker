// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { screen } from '@testing-library/react';
import { type ControlPoint, controlPointId, geoPoint, type GeoPoint } from '@roadbook-maker/core';
import { describe, expect, it } from 'vitest';

import type { RoutingError } from '../../routing/routing-service';
import { renderWithProviders } from '../../test/render';
import { RouteFailures } from './route-failures';
import type { SegmentFailure } from '../../application/segment-routing';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const MADRID: ControlPoint = { id: controlPointId('madrid'), position: at(-3.7038, 40.4168) };
const TOLEDO: ControlPoint = { id: controlPointId('toledo'), position: at(-4.0273, 39.8628) };
const CUENCA: ControlPoint = { id: controlPointId('cuenca'), position: at(-2.1374, 40.0704) };
const CONTROL_POINTS = [MADRID, TOLEDO, CUENCA];

/** A failure of the segment from `from` to `to`, of the given kind. */
function failure(from: ControlPoint, to: ControlPoint, kind: RoutingError['kind']): SegmentFailure {
  return { ends: { from, to }, error: { kind } };
}

describe('RouteFailures', () => {
  it('shows nothing when no segment failed', () => {
    renderWithProviders(<RouteFailures controlPoints={CONTROL_POINTS} failures={[]} />);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows one alert for each failed segment, with the numbers of its points', () => {
    renderWithProviders(
      <RouteFailures
        controlPoints={CONTROL_POINTS}
        failures={[
          failure(MADRID, TOLEDO, 'noRouteFound'),
          failure(TOLEDO, CUENCA, 'quotaExceeded'),
        ]}
      />,
    );

    const alerts = screen.getAllByRole('alert');
    expect(alerts).toHaveLength(2);
    expect(alerts[0]).toHaveTextContent('Points 1 → 2 could not be routed');
    expect(alerts[0]).toHaveTextContent('There is no road between these points.');
    expect(alerts[1]).toHaveTextContent('Points 2 → 3 could not be routed');
    expect(alerts[1]).toHaveTextContent('The API key has reached its request limit.');
  });

  it.each<{ kind: RoutingError['kind']; text: string }>([
    { kind: 'network', text: 'could not be reached' },
    { kind: 'invalidKey', text: 'rejected the API key' },
    { kind: 'quotaExceeded', text: 'reached its request limit' },
    { kind: 'noRouteFound', text: 'no road between these points' },
    { kind: 'serviceError', text: 'The routing service failed' },
  ])('explains a $kind error', ({ kind, text }) => {
    renderWithProviders(
      <RouteFailures controlPoints={CONTROL_POINTS} failures={[failure(MADRID, TOLEDO, kind)]} />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(text);
  });

  it('speaks the app language', () => {
    renderWithProviders(
      <RouteFailures
        controlPoints={CONTROL_POINTS}
        failures={[failure(TOLEDO, CUENCA, 'noRouteFound')]}
      />,
      { locale: 'es' },
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'No se ha podido calcular la ruta entre los puntos 2 → 3',
    );
  });
});
