// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { routedRoadbookV1 as fixture } from '@roadbook-maker/format';
import { describe, expect, it } from 'vitest';

import { isRoadbookFileV1 } from './validate-roadbook-file';

const { route } = fixture;
const [firstPoint, ...otherPoints] = route.controlPoints;
const drawnTulip = route.controlPoints[1]?.waypoint.tulip;
const [firstSegment, ...otherSegments] = route.segments;
const [firstEntry, ...otherEntries] = fixture.waypoints;

/** The fixture with its first control point changed. */
function withFirstControlPoint(point: object) {
  return { ...fixture, route: { ...route, controlPoints: [point, ...otherPoints] } };
}

/** The fixture with its first segment changed. */
function withFirstSegment(segment: object) {
  return { ...fixture, route: { ...route, segments: [segment, ...otherSegments] } };
}

/** The fixture with its first waypoint entry changed. */
function withFirstEntry(entry: object) {
  return { ...fixture, waypoints: [entry, ...otherEntries] };
}

const pendingSegment = {
  mode: 'routed',
  geometry: null,
  keptWaypoints: [
    {
      position: [-2.1254, 40.0731],
      waypoint: {
        id: '6c0ef176-ce5a-4a6d-bf27-84848c92215a',
        status: 'confirmed',
        automatic: false,
      },
    },
  ],
};

describe('isRoadbookFileV1', () => {
  it('accepts the fixture', () => {
    expect(isRoadbookFileV1(fixture)).toBe(true);
  });

  it('accepts a segment that needs routing, with the waypoints it keeps', () => {
    expect(isRoadbookFileV1(withFirstSegment(pendingSegment))).toBe(true);
  });

  it('accepts unknown distances', () => {
    expect(
      isRoadbookFileV1(withFirstEntry({ ...firstEntry, total: null, fromPrevious: null })),
    ).toBe(true);
  });

  it('accepts a position with an elevation', () => {
    expect(
      isRoadbookFileV1(withFirstControlPoint({ ...firstPoint, position: [-2.13, 40.07, 900] })),
    ).toBe(true);
  });

  it('accepts an empty roadbook', () => {
    expect(
      isRoadbookFileV1({ version: 1, route: { controlPoints: [], segments: [] }, waypoints: [] }),
    ).toBe(true);
  });

  it.each([
    ['null', null],
    ['a string', 'roadbook'],
    ['an array', [fixture]],
  ])('rejects %s', (_name, data) => {
    expect(isRoadbookFileV1(data)).toBe(false);
  });

  it('rejects a file without a version', () => {
    const { version: _version, ...withoutVersion } = fixture;
    expect(isRoadbookFileV1(withoutVersion)).toBe(false);
  });

  it('rejects another version', () => {
    expect(isRoadbookFileV1({ ...fixture, version: 2 })).toBe(false);
  });

  it('rejects an unknown field', () => {
    expect(isRoadbookFileV1({ ...fixture, name: 'Cuenca' })).toBe(false);
  });

  it('rejects an id that is not a lower-case UUID', () => {
    const id = firstPoint?.id.toUpperCase();
    expect(isRoadbookFileV1(withFirstControlPoint({ ...firstPoint, id }))).toBe(false);
  });

  it.each([
    ['a longitude out of range', [-180.5, 40.07]],
    ['a latitude out of range', [-2.13, 90.5]],
    ['only one number', [-2.13]],
    ['four numbers', [-2.13, 40.07, 900, 1]],
    ['text', ['-2.13', '40.07']],
  ])('rejects a position with %s', (_name, position) => {
    expect(isRoadbookFileV1(withFirstControlPoint({ ...firstPoint, position }))).toBe(false);
  });

  it('rejects an unknown waypoint status', () => {
    const waypoint = { ...firstPoint?.waypoint, status: 'done' };
    expect(isRoadbookFileV1(withFirstControlPoint({ ...firstPoint, waypoint }))).toBe(false);
  });

  it('rejects a line of only one point', () => {
    const geometry = firstSegment?.geometry.slice(0, 1);
    expect(isRoadbookFileV1(withFirstSegment({ ...firstSegment, geometry }))).toBe(false);
  });

  it('rejects a waypoint at the first point of a line', () => {
    const waypoints = firstSegment?.waypoints.map((placed) => ({ ...placed, index: 0 }));
    expect(isRoadbookFileV1(withFirstSegment({ ...firstSegment, waypoints }))).toBe(false);
  });

  it('rejects a segment that needs routing with the fields of a routed one', () => {
    expect(isRoadbookFileV1(withFirstSegment({ ...firstSegment, geometry: null }))).toBe(false);
  });

  it('rejects a negative distance', () => {
    expect(isRoadbookFileV1(withFirstEntry({ ...firstEntry, total: -10 }))).toBe(false);
  });

  it('accepts a waypoint with a tulip the user drew, and an unknown tulip to draw', () => {
    const waypoint = { ...firstPoint?.waypoint, tulip: drawnTulip };

    expect(isRoadbookFileV1(withFirstControlPoint({ ...firstPoint, waypoint }))).toBe(true);
    expect(isRoadbookFileV1(withFirstEntry({ ...firstEntry, tulip: null }))).toBe(true);
  });

  it('rejects a waypoint entry without its tulip to draw', () => {
    const { tulip: _tulip, ...entry } = firstEntry ?? {};

    expect(isRoadbookFileV1(withFirstEntry(entry))).toBe(false);
  });

  it.each([
    ['a point that is not in whole units', { end: [-60.5, 0], type: 'track', handles: [] }],
    ['a point of three numbers', { end: [-60, 0, 1], type: 'track', handles: [] }],
    ['an unknown type', { end: [-60, 0], type: 'motorway', handles: [] }],
    ['no handles', { end: [-60, 0], type: 'track' }],
  ])('rejects a road with %s', (_name, road) => {
    const tulip = { ...drawnTulip, roads: [road] };

    expect(isRoadbookFileV1(withFirstEntry({ ...firstEntry, tulip }))).toBe(false);
  });
});
