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

/** A line of six points, long enough to hold a few steps. */
const LONG_LINE = [
  [-3.71, 40.41],
  [-3.7, 40.42],
  [-3.69, 40.43],
  [-3.68, 40.44],
  [-3.67, 40.45],
  [-3.66, 40.46],
];

/** A response body like OpenRouteService's, with {@link LONG_LINE} and the given steps. */
function responseWithSteps(steps: unknown) {
  return {
    features: [
      {
        geometry: { type: 'LineString', coordinates: LONG_LINE },
        properties: { segments: [{ steps }] },
      },
    ],
  };
}

/** The suggested waypoints read from a response with these steps. */
function suggestedFor(steps: unknown) {
  const result = parseDirectionsResponse(responseWithSteps(steps));
  return result.ok ? result.value.suggestedWaypoints : undefined;
}

describe('parseDirectionsResponse suggested waypoints', () => {
  it('suggests a waypoint where each turn starts, in route order', () => {
    const steps = [
      { type: 11, way_points: [0, 1] }, // depart
      { type: 1, way_points: [1, 3] }, // turn right
      { type: 0, way_points: [3, 4] }, // turn left
      { type: 10, way_points: [5, 5] }, // goal
    ];

    expect(suggestedFor(steps)).toEqual([1, 3]);
  });

  it.each([
    { name: 'turn left', type: 0 },
    { name: 'turn right', type: 1 },
    { name: 'sharp left', type: 2 },
    { name: 'sharp right', type: 3 },
    { name: 'slight left', type: 4 },
    { name: 'slight right', type: 5 },
    { name: 'enter roundabout', type: 7 },
    { name: 'U-turn', type: 9 },
    { name: 'keep left', type: 12 },
    { name: 'keep right', type: 13 },
  ])('suggests one for $name', ({ type }) => {
    expect(suggestedFor([{ type, way_points: [2, 3] }])).toEqual([2]);
  });

  it.each([
    { name: 'straight on', type: 6 },
    { name: 'leave roundabout', type: 8 },
    { name: 'goal', type: 10 },
    { name: 'depart', type: 11 },
    { name: 'an unknown type', type: 99 },
  ])('suggests none for $name', ({ type }) => {
    expect(suggestedFor([{ type, way_points: [2, 3] }])).toEqual([]);
  });

  it('suggests none when the route has no steps', () => {
    const body = {
      features: [{ geometry: { type: 'LineString', coordinates: LONG_LINE }, properties: {} }],
    };
    const result = parseDirectionsResponse(body);

    expect(result.ok && result.value.suggestedWaypoints).toEqual([]);
  });

  it.each([
    { case: 'a step that is not an object', step: 'turn' },
    { case: 'a step with no type', step: { way_points: [2, 3] } },
    { case: 'a step with a text type', step: { type: '1', way_points: [2, 3] } },
    { case: 'a step with no way_points', step: { type: 1 } },
    { case: 'a step with a text index', step: { type: 1, way_points: ['2', 3] } },
    { case: 'a step with a fractional index', step: { type: 1, way_points: [2.5, 3] } },
    { case: 'a step with a negative index', step: { type: 1, way_points: [-1, 3] } },
    { case: 'a step past the end of the line', step: { type: 1, way_points: [6, 7] } },
  ])('skips $case and keeps the route', ({ step }) => {
    expect(suggestedFor([step, { type: 0, way_points: [4, 5] }])).toEqual([4]);
  });
});
