// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { parseDirectionsResponse } from './parse-directions-response';

/** A response body like OpenRouteService's, with the given line. */
function responseWith(coordinates: unknown) {
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: { type: 'LineString', coordinates },
        properties: { way_points: [0, 2], summary: { distance: 1234.5, duration: 98.7 } },
      },
    ],
  };
}

/** A short line through Madrid, as OpenRouteService returns it: [lon, lat]. */
const LINE = [
  [-3.7038, 40.4168],
  [-3.7, 40.42],
  [-3.6883, 40.4531],
];

const SERVICE_ERROR = { ok: false, error: { kind: 'serviceError' } };

describe('parseDirectionsResponse', () => {
  it('reads the line as GeoPoints', () => {
    expect(parseDirectionsResponse(responseWith(LINE))).toEqual({
      ok: true,
      value: {
        coordinates: [
          { lon: -3.7038, lat: 40.4168 },
          { lon: -3.7, lat: 40.42 },
          { lon: -3.6883, lat: 40.4531 },
        ],
        suggestedWaypoints: [],
      },
    });
  });

  it('ignores the elevation of each position', () => {
    const result = parseDirectionsResponse(
      responseWith([
        [-3.7, 40.4, 650.2],
        [-3.6, 40.5, 700],
      ]),
    );

    expect(result.ok && result.value.coordinates).toEqual([
      { lon: -3.7, lat: 40.4 },
      { lon: -3.6, lat: 40.5 },
    ]);
  });

  it.each([
    { case: 'not an object', body: 'oops' },
    { case: 'null', body: null },
    { case: 'no features', body: { type: 'FeatureCollection' } },
    { case: 'an empty list of features', body: { features: [] } },
    {
      case: 'a feature with no geometry',
      body: { features: [{ properties: { way_points: [0, 1] } }] },
    },
  ])('returns serviceError for $case', ({ body }) => {
    expect(parseDirectionsResponse(body)).toEqual(SERVICE_ERROR);
  });

  it('returns serviceError when the geometry is not a LineString', () => {
    const body = {
      features: [
        { geometry: { type: 'Point', coordinates: LINE }, properties: { way_points: [0, 2] } },
      ],
    };

    expect(parseDirectionsResponse(body)).toEqual(SERVICE_ERROR);
  });

  it.each([
    { case: 'no coordinates', coordinates: undefined },
    { case: 'an empty line', coordinates: [] },
    { case: 'a position that is not a list', coordinates: [[-3.7, 40.4], 'here'] },
    { case: 'a position with one number', coordinates: [[-3.7, 40.4], [-3.6]] },
    {
      case: 'a position with text',
      coordinates: [
        [-3.7, 40.4],
        ['-3.6', '40.5'],
      ],
    },
    {
      case: 'a latitude out of range',
      coordinates: [
        [-3.7, 40.4],
        [-3.6, 95],
      ],
    },
    {
      case: 'a longitude out of range',
      coordinates: [
        [-3.7, 40.4],
        [200, 40.5],
      ],
    },
  ])('returns serviceError for $case', ({ coordinates }) => {
    expect(parseDirectionsResponse(responseWith(coordinates))).toEqual(SERVICE_ERROR);
  });
});
