// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { createWaypoint, waypointId } from './waypoint';

describe('waypointId', () => {
  it('keeps the given value', () => {
    expect(waypointId('3f2c')).toBe('3f2c');
  });
});

describe('createWaypoint', () => {
  it('makes a waypoint with the given id that needs no review', () => {
    expect(createWaypoint(waypointId('w1'))).toEqual({ id: 'w1', needsReview: false });
  });
});
