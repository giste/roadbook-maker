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
  type RoutePointRef,
  setSegmentGeometry,
  setWaypoint,
  waypointId,
  createWaypoint,
  markForReview,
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
function renderPanel(
  selection: Selection,
  { locale = 'en', withRoute = route() }: { locale?: 'en' | 'es'; withRoute?: Route } = {},
) {
  const onRemoveControlPoint = vi.fn();
  const onRemoveRoutePoint = vi.fn();
  const onClearSelection = vi.fn();
  const onSetWaypoint = vi.fn();
  const onRemoveWaypoint = vi.fn();
  const onMarkReviewed = vi.fn();
  const onAcceptWaypoint = vi.fn();
  renderWithProviders(
    <SidePanel
      route={withRoute}
      selection={selection}
      onRemoveControlPoint={onRemoveControlPoint}
      onRemoveRoutePoint={onRemoveRoutePoint}
      onClearSelection={onClearSelection}
      onSetWaypoint={onSetWaypoint}
      onRemoveWaypoint={onRemoveWaypoint}
      onMarkReviewed={onMarkReviewed}
      onAcceptWaypoint={onAcceptWaypoint}
    />,
    { locale },
  );
  return {
    onRemoveControlPoint,
    onRemoveRoutePoint,
    onClearSelection,
    onSetWaypoint,
    onRemoveWaypoint,
    onMarkReviewed,
    onAcceptWaypoint,
  };
}

const W1 = createWaypoint(waypointId('w1'));
/** The calculated point MIDDLE: index 1 of segment 0. */
const MIDDLE_REF: RoutePointRef = { kind: 'calculated', segment: 0, index: 1 };

/** The selection of the control point `point`. */
function selectedControlPoint(point: ControlPoint): Selection {
  return { at: { kind: 'controlPoint', id: point.id }, position: point.position };
}
const SELECTED_MIDDLE: Selection = { at: MIDDLE_REF, position: MIDDLE };

describe('SidePanel', () => {
  it('shows a hint when nothing is selected', () => {
    renderPanel(null);

    expect(screen.getByText('Click the map to add a control point.')).toBeInTheDocument();
  });

  it('shows a selected calculated point: its segment and where it is', () => {
    renderPanel({ at: MIDDLE_REF, position: MIDDLE });

    expect(
      screen.getByRole('heading', { name: 'Route point between control points 1 and 2' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Latitude: 40\.10000/)).toBeInTheDocument();
    expect(screen.getByText(/Longitude: -3\.80000/)).toBeInTheDocument();
  });

  it('shows the hint when the selected calculated point is no longer there', () => {
    renderPanel({ at: MIDDLE_REF, position: at(0, 0) });

    expect(screen.getByText('Click the map to add a control point.')).toBeInTheDocument();
  });

  it('asks to clear the selection of a calculated point', () => {
    const { onClearSelection } = renderPanel(SELECTED_MIDDLE);

    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));

    expect(onClearSelection).toHaveBeenCalledOnce();
  });

  it('asks to remove the selected calculated point', () => {
    const { onRemoveRoutePoint, onRemoveControlPoint } = renderPanel(SELECTED_MIDDLE);

    fireEvent.click(screen.getByRole('button', { name: 'Remove point' }));

    expect(onRemoveRoutePoint).toHaveBeenCalledWith(MIDDLE_REF);
    expect(onRemoveControlPoint).not.toHaveBeenCalled();
  });

  it('shows the hint when the selected point no longer exists', () => {
    renderPanel({
      at: { kind: 'controlPoint', id: controlPointId('gone') },
      position: MADRID.position,
    });

    expect(screen.getByText('Click the map to add a control point.')).toBeInTheDocument();
  });

  it('shows which control point is selected and where it is', () => {
    renderPanel(selectedControlPoint(TOLEDO));

    expect(screen.getByRole('heading', { name: 'Control point 2 of 2' })).toBeInTheDocument();
    expect(screen.getByText(/Latitude: 39\.86280/)).toBeInTheDocument();
    expect(screen.getByText(/Longitude: -4\.02730/)).toBeInTheDocument();
  });

  it('formats the coordinates in the app language', () => {
    renderPanel(selectedControlPoint(MADRID), { locale: 'es' });

    expect(screen.getByRole('heading', { name: 'Punto de control 1 de 2' })).toBeInTheDocument();
    expect(screen.getByText(/Latitud: 40,41680/)).toBeInTheDocument();
  });

  it('asks to remove the selected point', () => {
    const { onRemoveControlPoint } = renderPanel(selectedControlPoint(TOLEDO));

    fireEvent.click(screen.getByRole('button', { name: 'Remove point' }));

    expect(onRemoveControlPoint).toHaveBeenCalledWith(TOLEDO.id);
  });

  it('asks to clear the selection', () => {
    const { onClearSelection } = renderPanel(selectedControlPoint(TOLEDO));

    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));

    expect(onClearSelection).toHaveBeenCalledOnce();
  });

  describe('waypoint button', () => {
    it('asks to make a control point a waypoint', () => {
      const { onSetWaypoint } = renderPanel(selectedControlPoint(TOLEDO));

      fireEvent.click(screen.getByRole('button', { name: 'Make waypoint' }));

      expect(onSetWaypoint).toHaveBeenCalledWith({ kind: 'controlPoint', id: TOLEDO.id });
    });

    it('asks to make a calculated point a waypoint', () => {
      const { onSetWaypoint } = renderPanel(SELECTED_MIDDLE);

      fireEvent.click(screen.getByRole('button', { name: 'Make waypoint' }));

      expect(onSetWaypoint).toHaveBeenCalledWith({ kind: 'calculated', segment: 0, index: 1 });
    });

    it('asks to remove the waypoint of a control point in between that is one', () => {
      // Madrid, Cuenca and Toledo: Cuenca is in between.
      const cuenca: ControlPoint = { id: controlPointId('cuenca'), position: at(-2.13, 40.07) };
      const threePoints = addControlPoint(
        addControlPoint(addControlPoint(EMPTY_ROUTE, MADRID), cuenca),
        TOLEDO,
      );
      const withRoute = setWaypoint(threePoints, { kind: 'controlPoint', id: cuenca.id }, W1);
      const { onRemoveWaypoint } = renderPanel(selectedControlPoint(cuenca), { withRoute });

      fireEvent.click(screen.getByRole('button', { name: 'Remove waypoint' }));

      expect(onRemoveWaypoint).toHaveBeenCalledWith(W1.id);
      expect(screen.queryByRole('button', { name: 'Make waypoint' })).not.toBeInTheDocument();
    });

    it('keeps the waypoint of the first or last control point: its button is disabled', async () => {
      const withRoute = setWaypoint(route(), { kind: 'controlPoint', id: MADRID.id }, W1);
      const { onRemoveWaypoint } = renderPanel(selectedControlPoint(MADRID), { withRoute });
      const button = screen.getByRole('button', { name: 'Remove waypoint' });

      fireEvent.click(button);
      fireEvent.focus(button);

      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(onRemoveWaypoint).not.toHaveBeenCalled();
      // The reason is in its tooltip, and is its description for screen readers.
      expect(await screen.findByRole('tooltip')).toHaveTextContent(
        'The start and the finish are always waypoints.',
      );
      expect(button).toHaveAccessibleDescription('The start and the finish are always waypoints.');
    });

    it('asks to remove the waypoint of a calculated point that is one', () => {
      const withRoute = setWaypoint(route(), { kind: 'calculated', segment: 0, index: 1 }, W1);
      const { onRemoveWaypoint } = renderPanel(SELECTED_MIDDLE, { withRoute });

      fireEvent.click(screen.getByRole('button', { name: 'Remove waypoint' }));

      expect(onRemoveWaypoint).toHaveBeenCalledWith(W1.id);
    });
  });

  describe('review notice', () => {
    it('asks to review a waypoint whose point moved, and marks it as reviewed', () => {
      const moved = markForReview(W1);
      const withRoute = setWaypoint(route(), { kind: 'controlPoint', id: MADRID.id }, moved);
      const { onMarkReviewed } = renderPanel(selectedControlPoint(MADRID), { withRoute });

      expect(screen.getByRole('status')).toHaveTextContent('This waypoint moved');
      fireEvent.click(screen.getByRole('button', { name: 'Mark as reviewed' }));

      expect(onMarkReviewed).toHaveBeenCalledWith(W1.id);
    });

    it('asks to review a calculated point too', () => {
      const moved = markForReview(W1);
      const withRoute = setWaypoint(route(), { kind: 'calculated', segment: 0, index: 1 }, moved);
      renderPanel(SELECTED_MIDDLE, { withRoute, locale: 'es' });

      expect(screen.getByRole('status')).toHaveTextContent('Este waypoint se ha movido');
    });

    it('says nothing about a waypoint that needs no review', () => {
      const withRoute = setWaypoint(route(), { kind: 'controlPoint', id: MADRID.id }, W1);
      renderPanel(selectedControlPoint(MADRID), { withRoute });

      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Mark as reviewed' })).not.toBeInTheDocument();
    });
  });

  describe('proposed waypoint', () => {
    const PROPOSAL = createWaypoint(waypointId('p1'), { status: 'proposed' });

    /** The panel with MIDDLE selected, where the route proposes a waypoint. */
    function renderProposal(locale: 'en' | 'es' = 'en') {
      const ref = { kind: 'calculated', segment: 0, index: 1 } as const;
      return renderPanel(SELECTED_MIDDLE, {
        withRoute: setWaypoint(route(), ref, PROPOSAL),
        locale,
      });
    }

    it('asks to accept it', () => {
      const { onAcceptWaypoint } = renderProposal();

      fireEvent.click(screen.getByRole('button', { name: 'Accept waypoint' }));

      expect(onAcceptWaypoint).toHaveBeenCalledWith(PROPOSAL.id);
    });

    it('asks to dismiss it, which removes it', () => {
      const { onRemoveWaypoint } = renderProposal();

      fireEvent.click(screen.getByRole('button', { name: 'Dismiss waypoint' }));

      expect(onRemoveWaypoint).toHaveBeenCalledWith(PROPOSAL.id);
    });

    it('shows accept and dismiss instead of remove', () => {
      renderProposal();

      expect(screen.queryByRole('button', { name: 'Remove waypoint' })).not.toBeInTheDocument();
    });

    it('speaks the app language', () => {
      renderProposal('es');

      expect(screen.getByRole('button', { name: 'Aceptar waypoint' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Descartar waypoint' })).toBeInTheDocument();
    });

    it('has no accept button for a confirmed waypoint', () => {
      const withRoute = setWaypoint(route(), { kind: 'calculated', segment: 0, index: 1 }, W1);
      renderPanel(SELECTED_MIDDLE, { withRoute });

      expect(screen.queryByRole('button', { name: 'Accept waypoint' })).not.toBeInTheDocument();
    });
  });
});
