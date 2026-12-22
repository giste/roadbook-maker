// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { routedRoadbookV1 as fixture } from '@roadbook-maker/format';
import { describe, expect, it } from 'vitest';

import { EMPTY_ROUTE, type Route } from '../domain/route';
import { createWaypoint, waypointId } from '../domain/waypoint';
import { err, ok } from '../result';
import { at, ROUTED_ROUTE } from './fixture-routes';
import { parseRoadbookJson } from './parse-roadbook';
import { serializeRoute } from './serialize-roadbook';

const { route } = fixture;
const [firstPoint, secondPoint, ...otherPoints] = route.controlPoints;
const [firstSegment, ...otherSegments] = route.segments;

/** The fixture's text with its route changed. */
function withRoute(changes: object): string {
  return JSON.stringify({ ...fixture, route: { ...route, ...changes } });
}

/** The fixture's text with its first segment changed. */
function withFirstSegment(segment: object): string {
  return withRoute({ segments: [segment, ...otherSegments] });
}

const INCONSISTENT = err({ kind: 'inconsistentRoute' });

describe('parseRoadbookJson', () => {
  it('reads the fixture as its route', () => {
    expect(parseRoadbookJson(JSON.stringify(fixture))).toEqual(ok(ROUTED_ROUTE));
  });

  it('reads what serializeRoute wrote, with a segment that needs routing', () => {
    const kept = createWaypoint(waypointId('00000000-0000-4000-8000-000000000000'));
    const original: Route = {
      ...ROUTED_ROUTE,
      segments: [
        { line: null, keptWaypoints: [{ waypoint: kept, position: at(-2.1254, 40.0731) }] },
        ...ROUTED_ROUTE.segments.slice(1),
      ],
    };

    expect(parseRoadbookJson(serializeRoute(original))).toEqual(ok(original));
  });

  it('reads an empty roadbook', () => {
    expect(parseRoadbookJson(serializeRoute(EMPTY_ROUTE))).toEqual(ok(EMPTY_ROUTE));
  });

  it('reads the tulip the user drew, with a road that starts apart and one that bends', () => {
    const parsed = parseRoadbookJson(JSON.stringify(fixture));
    if (!parsed.ok) throw new Error('The fixture does not parse');

    expect(parsed.value.controlPoints[1]?.waypoint?.tulip).toEqual({
      track: {
        roadIn: { end: { x: 0, y: 35 }, type: 'track', handles: [] },
        roadOut: { end: { x: 40, y: -50 }, type: 'tarmacRoad', handles: [{ x: 5, y: -30 }] },
      },
      roads: [{ start: { x: -5, y: 3 }, end: { x: -60, y: 0 }, type: 'smallTrack', handles: [] }],
    });
    expect(parsed.value.controlPoints[0]?.waypoint).not.toHaveProperty('tulip');
  });

  it('ignores the waypoint list, its distances and its tulips', () => {
    const text = JSON.stringify({ ...fixture, waypoints: [] });

    expect(parseRoadbookJson(text)).toEqual(ok(ROUTED_ROUTE));
  });

  it('drops elevations', () => {
    const text = withRoute({
      controlPoints: [
        { ...firstPoint, position: [-2.13, 40.07, 900] },
        secondPoint,
        ...otherPoints,
      ],
    });

    expect(parseRoadbookJson(text)).toEqual(ok(ROUTED_ROUTE));
  });

  it.each([
    ['text that is not JSON', 'roadbook'],
    ['empty text', ''],
    ['cut JSON', JSON.stringify(fixture).slice(0, 100)],
  ])('rejects %s as invalid JSON', (_name, text) => {
    expect(parseRoadbookJson(text)).toEqual(err({ kind: 'invalidJson' }));
  });

  it('rejects a newer format version, saying which', () => {
    const text = JSON.stringify({ version: 2, roadbook: {} });

    expect(parseRoadbookJson(text)).toEqual(err({ kind: 'unsupportedVersion', version: 2 }));
  });

  it.each([
    ['JSON that is not an object', '42'],
    ['null', 'null'],
    ['a file without a version', JSON.stringify({ route: fixture.route })],
    ['an older version', JSON.stringify({ ...fixture, version: 0 })],
    ['a version that is not a whole number', JSON.stringify({ ...fixture, version: 1.5 })],
    ['a version as text', JSON.stringify({ ...fixture, version: '2' })],
    ['a file that the schema rejects', JSON.stringify({ version: 1 })],
  ])('rejects %s as an invalid format', (_name, text) => {
    expect(parseRoadbookJson(text)).toEqual(err({ kind: 'invalidFormat' }));
  });

  it('rejects a segment too many', () => {
    expect(parseRoadbookJson(withRoute({ segments: [...route.segments, firstSegment] }))).toEqual(
      INCONSISTENT,
    );
  });

  it('rejects a segment too few', () => {
    expect(parseRoadbookJson(withRoute({ segments: [firstSegment] }))).toEqual(INCONSISTENT);
  });

  it('rejects segments without control points', () => {
    expect(parseRoadbookJson(withRoute({ controlPoints: [], segments: [firstSegment] }))).toEqual(
      INCONSISTENT,
    );
  });

  it('rejects two control points with the same id', () => {
    const twin = { ...secondPoint, id: firstPoint?.id };
    const text = withRoute({ controlPoints: [firstPoint, twin, ...otherPoints] });

    expect(parseRoadbookJson(text)).toEqual(INCONSISTENT);
  });

  it('rejects two waypoints with the same id', () => {
    const waypoints = firstSegment?.waypoints.map((placed) => ({
      ...placed,
      waypoint: { ...placed.waypoint, id: firstPoint?.waypoint.id },
    }));

    expect(parseRoadbookJson(withFirstSegment({ ...firstSegment, waypoints }))).toEqual(
      INCONSISTENT,
    );
  });

  it('rejects a kept waypoint with the id of another waypoint', () => {
    const pending = {
      mode: 'routed',
      geometry: null,
      keptWaypoints: [{ position: [-2.1254, 40.0731], waypoint: firstPoint?.waypoint }],
    };

    expect(parseRoadbookJson(withFirstSegment(pending))).toEqual(INCONSISTENT);
  });

  it.each([
    ['the last point', 3],
    ['no point', 4],
  ])('rejects a waypoint at %s of its line', (_name, index) => {
    const waypoints = firstSegment?.waypoints.map((placed) => ({ ...placed, index }));

    expect(parseRoadbookJson(withFirstSegment({ ...firstSegment, waypoints }))).toEqual(
      INCONSISTENT,
    );
  });

  it('rejects two waypoints at the same point', () => {
    const waypoint = {
      id: '00000000-0000-4000-8000-000000000000',
      status: 'confirmed',
      automatic: false,
    };
    const waypoints = [...(firstSegment?.waypoints ?? []), { index: 2, waypoint }];

    expect(parseRoadbookJson(withFirstSegment({ ...firstSegment, waypoints }))).toEqual(
      INCONSISTENT,
    );
  });
});
