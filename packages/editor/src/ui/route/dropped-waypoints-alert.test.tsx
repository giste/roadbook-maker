// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '../../test/render';
import { DroppedWaypointsAlert } from './dropped-waypoints-alert';

describe('DroppedWaypointsAlert', () => {
  it('shows nothing when no waypoint was removed', () => {
    renderWithProviders(<DroppedWaypointsAlert count={0} onClose={vi.fn()} />);

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('says how many waypoints were removed, and why', () => {
    renderWithProviders(<DroppedWaypointsAlert count={2} onClose={vi.fn()} />);

    const alert = screen.getByRole('status');
    expect(alert).toHaveTextContent('2 waypoints were removed');
    expect(alert).toHaveTextContent('Their road is no longer on the route.');
  });

  it('uses the singular for one waypoint', () => {
    renderWithProviders(<DroppedWaypointsAlert count={1} onClose={vi.fn()} />);

    expect(screen.getByRole('status')).toHaveTextContent('1 waypoint was removed');
  });

  it('speaks the app language', () => {
    renderWithProviders(<DroppedWaypointsAlert count={3} onClose={vi.fn()} />, {
      locale: 'es',
    });

    expect(screen.getByRole('status')).toHaveTextContent('Se han quitado 3 waypoints');
  });

  it('asks to close', () => {
    const onClose = vi.fn();
    renderWithProviders(<DroppedWaypointsAlert count={1} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledOnce();
  });
});
