// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import {
  addControlPoint,
  type ControlPoint,
  controlPointId,
  moveControlPoint,
  removeControlPoint,
} from './control-point';
import { type GeoPoint, geoPoint } from './geo-point';

/** A valid point for the tests. */
function at(lon: number, lat: number): GeoPoint {
  const point = geoPoint({ lon, lat });
  if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
  return point.value;
}

const a: ControlPoint = { id: controlPointId('a'), position: at(-3.7, 40.4) };
const b: ControlPoint = { id: controlPointId('b'), position: at(-3.6, 40.5) };
const c: ControlPoint = { id: controlPointId('c'), position: at(-3.5, 40.6) };

describe('addControlPoint', () => {
  it('adds the point at the end', () => {
    expect(addControlPoint([a, b], c)).toEqual([a, b, c]);
  });

  it('adds the first point to an empty list', () => {
    expect(addControlPoint([], a)).toEqual([a]);
  });

  it('does not change the original list', () => {
    const points: readonly ControlPoint[] = [a];

    addControlPoint(points, b);

    expect(points).toEqual([a]);
  });
});

describe('moveControlPoint', () => {
  it('moves the point with the id, keeping its id and place', () => {
    const moved = moveControlPoint([a, b, c], b.id, at(0, 0));

    expect(moved).toEqual([a, { id: b.id, position: at(0, 0) }, c]);
  });

  it('returns an equal list when no point has the id', () => {
    expect(moveControlPoint([a, b], controlPointId('unknown'), at(0, 0))).toEqual([a, b]);
  });

  it('does not change the original list or point', () => {
    const points: readonly ControlPoint[] = [a];

    moveControlPoint(points, a.id, at(0, 0));

    expect(points).toEqual([a]);
    expect(a.position).toEqual(at(-3.7, 40.4));
  });
});

describe('removeControlPoint', () => {
  it('removes the point with the id', () => {
    expect(removeControlPoint([a, b, c], b.id)).toEqual([a, c]);
  });

  it('returns an equal list when no point has the id', () => {
    expect(removeControlPoint([a, b], controlPointId('unknown'))).toEqual([a, b]);
  });

  it('does not change the original list', () => {
    const points: readonly ControlPoint[] = [a, b];

    removeControlPoint(points, a.id);

    expect(points).toEqual([a, b]);
  });
});
