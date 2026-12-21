// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { defaultTulip } from './default-tulip';
import type { Tulip } from './tulip';
import { createWaypoint, markForReview, tulipOf, waypointId } from './waypoint';

describe('waypointId', () => {
  it('keeps the given value', () => {
    expect(waypointId('3f2c')).toBe('3f2c');
  });
});

describe('createWaypoint', () => {
  it('makes a confirmed waypoint with the given id, made by the user', () => {
    expect(createWaypoint(waypointId('w1'))).toEqual({
      id: 'w1',
      status: 'confirmed',
      automatic: false,
    });
  });

  it('makes a waypoint with the given status', () => {
    expect(createWaypoint(waypointId('w1'), { status: 'proposed' })).toMatchObject({
      status: 'proposed',
    });
  });

  it('makes an automatic waypoint', () => {
    expect(createWaypoint(waypointId('w1'), { automatic: true })).toMatchObject({
      automatic: true,
    });
  });
});

describe('markForReview', () => {
  it('makes a copy that needs review, with the same id', () => {
    const waypoint = createWaypoint(waypointId('w1'));

    expect(markForReview(waypoint)).toEqual({
      id: 'w1',
      status: 'needsReview',
      automatic: false,
    });
    expect(waypoint.status).toBe('confirmed');
  });
});

describe('tulipOf', () => {
  it('gives the default tulip from the turn while the user has not drawn one', () => {
    const waypoint = createWaypoint(waypointId('w1'));

    expect(tulipOf(waypoint, 90)).toEqual(defaultTulip(90));
  });

  it('gives the tulip the user drew, whatever the turn', () => {
    const drawn: Tulip = {
      track: {
        roadIn: { end: { x: 0, y: 35 }, type: 'tarmacRoad', handles: [] },
        roadOut: { end: { x: -40, y: -40 }, type: 'track', handles: [] },
      },
      roads: [],
    };
    const waypoint = { ...createWaypoint(waypointId('w1')), tulip: drawn };

    expect(tulipOf(waypoint, 90)).toBe(drawn);
  });
});
