// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { geoPoint, isSamePosition } from './geo-point';

describe('geoPoint', () => {
  it('creates a point with the given longitude and latitude', () => {
    // Madrid.
    expect(geoPoint({ lon: -3.7038, lat: 40.4168 })).toEqual({
      ok: true,
      value: { lon: -3.7038, lat: 40.4168 },
    });
  });

  it.each([
    { lon: -180, lat: 0 },
    { lon: 180, lat: 0 },
    { lon: 0, lat: -90 },
    { lon: 0, lat: 90 },
  ])('accepts the bound lon $lon, lat $lat', (position) => {
    expect(geoPoint(position).ok).toBe(true);
  });

  it.each([
    { lon: -180.000001 },
    { lon: 180.000001 },
    { lon: Number.NaN },
    { lon: Number.POSITIVE_INFINITY },
    { lon: Number.NEGATIVE_INFINITY },
  ])('rejects longitude $lon', ({ lon }) => {
    expect(geoPoint({ lon, lat: 0 })).toEqual({
      ok: false,
      error: { kind: 'longitudeOutOfRange' },
    });
  });

  it.each([
    { lat: -90.000001 },
    { lat: 90.000001 },
    { lat: Number.NaN },
    { lat: Number.POSITIVE_INFINITY },
    { lat: Number.NEGATIVE_INFINITY },
  ])('rejects latitude $lat', ({ lat }) => {
    expect(geoPoint({ lon: 0, lat })).toEqual({
      ok: false,
      error: { kind: 'latitudeOutOfRange' },
    });
  });

  it('reports the longitude first when both are out of range', () => {
    expect(geoPoint({ lon: 200, lat: 100 })).toEqual({
      ok: false,
      error: { kind: 'longitudeOutOfRange' },
    });
  });
});

describe('isSamePosition', () => {
  /** A valid point for the tests. */
  function at(lon: number, lat: number) {
    const point = geoPoint({ lon, lat });
    if (!point.ok) throw new Error(`Invalid test point: ${String(lon)}, ${String(lat)}`);
    return point.value;
  }

  it('is true for two copies of the same position', () => {
    expect(isSamePosition(at(-3.7, 40.4), at(-3.7, 40.4))).toBe(true);
  });

  it('is false when the longitude differs', () => {
    expect(isSamePosition(at(-3.7, 40.4), at(-3.6, 40.4))).toBe(false);
  });

  it('is false when the latitude differs', () => {
    expect(isSamePosition(at(-3.7, 40.4), at(-3.7, 40.5))).toBe(false);
  });
});
