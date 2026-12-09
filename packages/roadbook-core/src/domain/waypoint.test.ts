// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { createWaypoint, markForReview, waypointId } from './waypoint';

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

describe('markForReview', () => {
  it('makes a copy that needs review, with the same id', () => {
    const waypoint = createWaypoint(waypointId('w1'));

    expect(markForReview(waypoint)).toEqual({ id: 'w1', needsReview: true });
    expect(waypoint.needsReview).toBe(false);
  });
});
