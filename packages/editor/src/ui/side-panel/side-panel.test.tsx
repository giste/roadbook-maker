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
  const onRemovePoint = vi.fn();
  const onClearSelection = vi.fn();
  const onSetWaypoint = vi.fn();
  const onRemoveWaypoint = vi.fn();
  const onMarkReviewed = vi.fn();
  const onAcceptWaypoint = vi.fn();
  renderWithProviders(
    <SidePanel
      route={withRoute}
      selection={selection}
      onRemovePoint={onRemovePoint}
      onClearSelection={onClearSelection}
      onSetWaypoint={onSetWaypoint}
      onRemoveWaypoint={onRemoveWaypoint}
      onMarkReviewed={onMarkReviewed}
      onAcceptWaypoint={onAcceptWaypoint}
    />,
    { locale },
  );
  return {
    onRemovePoint,
    onClearSelection,
    onSetWaypoint,
    onRemoveWaypoint,
    onMarkReviewed,
    onAcceptWaypoint,
  };
}

const W1 = createWaypoint(waypointId('w1'));
/** The calculated point MIDDLE: index 1 of segment 0. */
const MIDDLE_REF: RoutePointRef = { control: MADRID.id, offset: 1 };

/** The selection of the control point `point`. */
function selectedControlPoint(point: ControlPoint): Selection {
  return { at: { control: point.id, offset: 0 }, position: point.position };
}
const SELECTED_MIDDLE: Selection = { at: MIDDLE_REF, position: MIDDLE };

describe('SidePanel', () => {
  /** The toolbar's buttons, by name, in their order. */
  const BUTTONS = [
    'Make waypoint',
    'Accept waypoint',
    'Mark as reviewed',
    'Remove point',
    'Clear selection',
  ];

  it.each([
    { case: 'nothing is selected', selection: null },
    {
      case: 'the selected point no longer exists',
      selection: { at: { control: controlPointId('gone'), offset: 0 }, position: MADRID.position },
    },
    {
      case: 'the selected calculated point is no longer there',
      selection: { at: MIDDLE_REF, position: at(0, 0) },
    },
  ])('shows every button, disabled, when $case', async ({ selection }) => {
    const { onRemovePoint, onClearSelection, onSetWaypoint } = renderPanel(selection);
    const buttons = screen.getAllByRole('button');

    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual(BUTTONS);
    for (const button of buttons) {
      expect(button).toHaveAttribute('aria-disabled', 'true');
      fireEvent.click(button);
    }
    expect(onSetWaypoint).not.toHaveBeenCalled();
    expect(onRemovePoint).not.toHaveBeenCalled();
    expect(onClearSelection).not.toHaveBeenCalled();
    // Each says why in its tooltip.
    fireEvent.focus(screen.getByRole('button', { name: 'Remove point' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Select a point first.');
  });

  it('keeps the buttons in the same places with a point selected', () => {
    renderPanel(SELECTED_MIDDLE);

    expect(
      screen.getAllByRole('button').map((button) => button.getAttribute('aria-label')),
    ).toEqual(BUTTONS);
  });

  it('asks to remove the selected calculated point', () => {
    const { onRemovePoint } = renderPanel(SELECTED_MIDDLE);

    fireEvent.click(screen.getByRole('button', { name: 'Remove point' }));

    expect(onRemovePoint).toHaveBeenCalledWith(MIDDLE_REF);
  });

  it('asks to remove the selected control point', () => {
    const { onRemovePoint } = renderPanel(selectedControlPoint(TOLEDO));

    fireEvent.click(screen.getByRole('button', { name: 'Remove point' }));

    expect(onRemovePoint).toHaveBeenCalledWith({ control: TOLEDO.id, offset: 0 });
  });

  it('asks to clear the selection', () => {
    const { onClearSelection } = renderPanel(selectedControlPoint(TOLEDO));

    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));

    expect(onClearSelection).toHaveBeenCalledOnce();
  });

  it('speaks the app language', () => {
    renderPanel(null, { locale: 'es' });

    expect(screen.getByRole('button', { name: 'Quitar punto' })).toBeInTheDocument();
  });

  describe('waypoint button', () => {
    it('asks to make a control point a waypoint', () => {
      const { onSetWaypoint } = renderPanel(selectedControlPoint(TOLEDO));

      fireEvent.click(screen.getByRole('button', { name: 'Make waypoint' }));

      expect(onSetWaypoint).toHaveBeenCalledWith({ control: TOLEDO.id, offset: 0 });
    });

    it('asks to make a calculated point a waypoint', () => {
      const { onSetWaypoint } = renderPanel(SELECTED_MIDDLE);

      fireEvent.click(screen.getByRole('button', { name: 'Make waypoint' }));

      expect(onSetWaypoint).toHaveBeenCalledWith({ control: MADRID.id, offset: 1 });
    });

    it('asks to remove the waypoint of a control point in between that is one', () => {
      // Madrid, Cuenca and Toledo: Cuenca is in between.
      const cuenca: ControlPoint = { id: controlPointId('cuenca'), position: at(-2.13, 40.07) };
      const threePoints = addControlPoint(
        addControlPoint(addControlPoint(EMPTY_ROUTE, MADRID), cuenca),
        TOLEDO,
      );
      const withRoute = setWaypoint(threePoints, { control: cuenca.id, offset: 0 }, W1);
      const { onRemoveWaypoint } = renderPanel(selectedControlPoint(cuenca), { withRoute });

      fireEvent.click(screen.getByRole('button', { name: 'Remove waypoint' }));

      expect(onRemoveWaypoint).toHaveBeenCalledWith(W1.id);
      expect(screen.queryByRole('button', { name: 'Make waypoint' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Remove waypoint' })).not.toHaveAttribute(
        'aria-disabled',
      );
    });

    it('keeps the waypoint of the first or last control point: its button is disabled', async () => {
      const withRoute = setWaypoint(route(), { control: MADRID.id, offset: 0 }, W1);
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
      const withRoute = setWaypoint(route(), { control: MADRID.id, offset: 1 }, W1);
      const { onRemoveWaypoint } = renderPanel(SELECTED_MIDDLE, { withRoute });

      fireEvent.click(screen.getByRole('button', { name: 'Remove waypoint' }));

      expect(onRemoveWaypoint).toHaveBeenCalledWith(W1.id);
    });
  });

  describe('mark as reviewed button', () => {
    it('marks a waypoint whose point moved as reviewed', () => {
      const moved = markForReview(W1);
      const withRoute = setWaypoint(route(), { control: MADRID.id, offset: 0 }, moved);
      const { onMarkReviewed } = renderPanel(selectedControlPoint(MADRID), { withRoute });

      fireEvent.click(screen.getByRole('button', { name: 'Mark as reviewed' }));

      expect(onMarkReviewed).toHaveBeenCalledWith(W1.id);
    });

    it('marks a calculated point too, in the app language', () => {
      const moved = markForReview(W1);
      const withRoute = setWaypoint(route(), MIDDLE_REF, moved);
      const { onMarkReviewed } = renderPanel(SELECTED_MIDDLE, { withRoute, locale: 'es' });

      fireEvent.click(screen.getByRole('button', { name: 'Marcar como revisado' }));

      expect(onMarkReviewed).toHaveBeenCalledWith(W1.id);
    });

    it.each([
      { case: 'a waypoint that did not move', withRoute: setWaypoint(route(), MIDDLE_REF, W1) },
      { case: 'a plain point', withRoute: route() },
    ])('is disabled for $case, and says why', async ({ withRoute }) => {
      const { onMarkReviewed } = renderPanel(SELECTED_MIDDLE, { withRoute });
      const button = screen.getByRole('button', { name: 'Mark as reviewed' });

      fireEvent.click(button);
      fireEvent.focus(button);

      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(onMarkReviewed).not.toHaveBeenCalled();
      expect(await screen.findByRole('tooltip')).toHaveTextContent(
        'Only a waypoint that moved needs review.',
      );
    });
  });

  describe('proposed waypoint', () => {
    const PROPOSAL = createWaypoint(waypointId('p1'), { status: 'proposed' });

    /** The panel with MIDDLE selected, where the route proposes a waypoint. */
    function renderProposal(locale: 'en' | 'es' = 'en') {
      const ref = { control: MADRID.id, offset: 1 } as const;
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

    it('shows dismiss in place of remove', () => {
      renderProposal();

      expect(
        screen.getAllByRole('button').map((button) => button.getAttribute('aria-label')),
      ).toEqual([
        'Dismiss waypoint',
        'Accept waypoint',
        'Mark as reviewed',
        'Remove point',
        'Clear selection',
      ]);
    });

    it('speaks the app language', () => {
      renderProposal('es');

      expect(screen.getByRole('button', { name: 'Aceptar waypoint' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Descartar waypoint' })).toBeInTheDocument();
    });

    it.each([
      { case: 'a confirmed waypoint', withRoute: setWaypoint(route(), MIDDLE_REF, W1) },
      { case: 'a plain point', withRoute: route() },
    ])('cannot accept $case, and says why', async ({ withRoute }) => {
      const { onAcceptWaypoint } = renderPanel(SELECTED_MIDDLE, { withRoute });
      const button = screen.getByRole('button', { name: 'Accept waypoint' });

      fireEvent.click(button);
      fireEvent.focus(button);

      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(onAcceptWaypoint).not.toHaveBeenCalled();
      expect(await screen.findByRole('tooltip')).toHaveTextContent(
        'Only a proposed waypoint can be accepted.',
      );
    });
  });
});
