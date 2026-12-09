// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { fireEvent, screen } from '@testing-library/react';
import {
  addControlPoint,
  type ControlPoint,
  controlPointId,
  EMPTY_ROUTE,
  geoPoint,
  type GeoPoint,
  type Route,
  setSegmentGeometry,
} from '@roadbook-maker/core';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../test/render';
import type { Selection } from '../selection';
import { SidePanel } from './side-panel';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const MADRID: ControlPoint = { id: controlPointId('madrid'), position: at(-3.7038, 40.4168) };
const TOLEDO: ControlPoint = { id: controlPointId('toledo'), position: at(-4.0273, 39.8628) };
/** The calculated point between them, at index 1 of segment 0. */
const MIDDLE = at(-3.8, 40.1);

/** A route from Madrid to Toledo, routed through MIDDLE. */
function route(): Route {
  const unrouted = addControlPoint(addControlPoint(EMPTY_ROUTE, MADRID), TOLEDO);
  return setSegmentGeometry(unrouted, { from: MADRID, to: TOLEDO }, [
    MADRID.position,
    MIDDLE,
    TOLEDO.position,
  ]);
}

/** Renders the panel with both points and `selection`, and fake callbacks. */
function renderPanel(selection: Selection, locale: 'en' | 'es' = 'en') {
  const onRemoveControlPoint = vi.fn();
  const onClearSelection = vi.fn();
  renderWithProviders(
    <SidePanel
      route={route()}
      selection={selection}
      onRemoveControlPoint={onRemoveControlPoint}
      onClearSelection={onClearSelection}
    />,
    { locale },
  );
  return { onRemoveControlPoint, onClearSelection };
}

describe('SidePanel', () => {
  it('shows a hint when nothing is selected', () => {
    renderPanel(null);

    expect(screen.getByText('Click the map to add a control point.')).toBeInTheDocument();
  });

  it('shows a selected calculated point: its segment and where it is', () => {
    renderPanel({ kind: 'routePoint', segment: 0, index: 1, position: MIDDLE });

    expect(
      screen.getByRole('heading', { name: 'Route point between control points 1 and 2' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Latitude: 40\.10000/)).toBeInTheDocument();
    expect(screen.getByText(/Longitude: -3\.80000/)).toBeInTheDocument();
  });

  it('shows the hint when the selected calculated point is no longer there', () => {
    renderPanel({ kind: 'routePoint', segment: 0, index: 1, position: at(0, 0) });

    expect(screen.getByText('Click the map to add a control point.')).toBeInTheDocument();
  });

  it('asks to clear the selection of a calculated point', () => {
    const { onClearSelection } = renderPanel({
      kind: 'routePoint',
      segment: 0,
      index: 1,
      position: MIDDLE,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));

    expect(onClearSelection).toHaveBeenCalledOnce();
  });

  it('shows the hint when the selected point no longer exists', () => {
    renderPanel({ kind: 'controlPoint', id: controlPointId('gone') });

    expect(screen.getByText('Click the map to add a control point.')).toBeInTheDocument();
  });

  it('shows which control point is selected and where it is', () => {
    renderPanel({ kind: 'controlPoint', id: TOLEDO.id });

    expect(screen.getByRole('heading', { name: 'Control point 2 of 2' })).toBeInTheDocument();
    expect(screen.getByText(/Latitude: 39\.86280/)).toBeInTheDocument();
    expect(screen.getByText(/Longitude: -4\.02730/)).toBeInTheDocument();
  });

  it('formats the coordinates in the app language', () => {
    renderPanel({ kind: 'controlPoint', id: MADRID.id }, 'es');

    expect(screen.getByRole('heading', { name: 'Punto de control 1 de 2' })).toBeInTheDocument();
    expect(screen.getByText(/Latitud: 40,41680/)).toBeInTheDocument();
  });

  it('asks to remove the selected point', () => {
    const { onRemoveControlPoint } = renderPanel({ kind: 'controlPoint', id: TOLEDO.id });

    fireEvent.click(screen.getByRole('button', { name: 'Remove point' }));

    expect(onRemoveControlPoint).toHaveBeenCalledWith(TOLEDO.id);
  });

  it('asks to clear the selection', () => {
    const { onClearSelection } = renderPanel({ kind: 'controlPoint', id: TOLEDO.id });

    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));

    expect(onClearSelection).toHaveBeenCalledOnce();
  });
});
