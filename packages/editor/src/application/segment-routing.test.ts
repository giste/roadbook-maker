// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import {
  type ControlPoint,
  controlPointId,
  type GeoPoint,
  geoPoint,
  type SegmentEnds,
} from '@roadbook-maker/core';
import { describe, expect, it } from 'vitest';

import {
  failuresToShow,
  type RecordedFailure,
  recordFailure,
  requestKey,
  segmentKey,
  segmentsToRoute,
} from './segment-routing';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const A: ControlPoint = { id: controlPointId('a'), position: at(-3.7, 40.4) };
const B: ControlPoint = { id: controlPointId('b'), position: at(-3.6, 40.5) };
const C: ControlPoint = { id: controlPointId('c'), position: at(-3.5, 40.6) };
const AB: SegmentEnds = { from: A, to: B };
const BC: SegmentEnds = { from: B, to: C };

/** A failure of `ends`, asked with `apiKey`. */
function failure(ends: SegmentEnds, apiKey = 'key'): RecordedFailure {
  return { ends, error: { kind: 'noRouteFound' }, segmentKey: segmentKey(ends), apiKey };
}

describe('segmentKey', () => {
  it('is the same for the same ends, and changes when an end moves', () => {
    const moved: SegmentEnds = { from: A, to: { ...B, position: at(-3.61, 40.5) } };

    expect(segmentKey({ from: A, to: B })).toBe(segmentKey(AB));
    expect(segmentKey(moved)).not.toBe(segmentKey(AB));
  });
});

describe('segmentsToRoute', () => {
  it('gives every pending segment when nothing was asked yet', () => {
    expect(segmentsToRoute([AB, BC], 'key', new Set(), [])).toEqual([AB, BC]);
  });

  it('leaves out a segment waiting for an answer', () => {
    const inFlight = new Set([requestKey('key', AB)]);

    expect(segmentsToRoute([AB, BC], 'key', inFlight, [])).toEqual([BC]);
  });

  it('leaves out a segment that failed with this key, but not with another key', () => {
    const failures = [failure(AB, 'old-key')];

    expect(segmentsToRoute([AB, BC], 'old-key', new Set(), failures)).toEqual([BC]);
    expect(segmentsToRoute([AB, BC], 'new-key', new Set(), failures)).toEqual([AB, BC]);
  });
});

describe('recordFailure', () => {
  it('replaces the older failure of the same segment', () => {
    const newer = { ...failure(AB), error: { kind: 'network' } as const };

    expect(recordFailure([failure(AB), failure(BC)], newer)).toEqual([failure(BC), newer]);
  });
});

describe('failuresToShow', () => {
  it('shows the failures of pending segments asked with the current key', () => {
    const failures = [failure(AB), failure(BC, 'old-key')];

    expect(failuresToShow(failures, [AB, BC], 'key')).toEqual([
      { ends: AB, error: { kind: 'noRouteFound' } },
    ]);
  });

  it('hides the failure of a segment that no longer needs routing', () => {
    expect(failuresToShow([failure(AB)], [BC], 'key')).toEqual([]);
  });

  it('shows nothing without a key', () => {
    expect(failuresToShow([failure(AB)], [AB], null)).toEqual([]);
  });
});
