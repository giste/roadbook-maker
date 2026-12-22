// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { addRoad } from './add-road';
import { defaultTulip } from './default-tulip';
import type { CanvasPoint, Road, Tulip } from './tulip';

/** A straight plain track from the junction to `end`. */
function road(end: CanvasPoint): Road {
  return { end, type: 'track', handles: [] };
}

/** A road from the junction pointing `degrees` as the rider sees them (0 up, 90 right). */
function roadTowards(degrees: number): Road {
  const radians = (degrees * Math.PI) / 180;
  return road({ x: 50 * Math.sin(radians), y: -50 * Math.cos(radians) });
}

/** The end of the road `addRoad` adds to `tulip`. */
function newEnd(tulip: Tulip): CanvasPoint | undefined {
  return addRoad(tulip, 'track').roads.at(-1)?.end;
}

describe('addRoad', () => {
  it('adds a straight road of the type from the junction, after the other roads', () => {
    const tulip: Tulip = { ...defaultTulip(90), roads: [road({ x: -60, y: 0 })] };

    const after = addRoad(tulip, 'offTrack');

    expect(after.roads).toHaveLength(2);
    expect(after.roads[0]).toBe(tulip.roads[0]);
    expect(after.roads[1]).toMatchObject({ type: 'offTrack', handles: [] });
    expect(after.roads[1]).not.toHaveProperty('start');
    expect(after.track).toBe(tulip.track);
  });

  it('goes straight on when nothing is there, as long as a default way out', () => {
    // The way out turns right, so straight on is free.
    expect(newEnd(defaultTulip(90))).toEqual({ x: 0, y: -60 });
  });

  it('tries straight on, right, left, ahead right, ahead left, behind right, behind left', () => {
    // The way out goes straight on, so the first is taken. Each road added takes the next one.
    let tulip = defaultTulip(0);
    const ends: (CanvasPoint | undefined)[] = [];
    for (let i = 0; i < 6; i++) {
      tulip = addRoad(tulip, 'track');
      ends.push(tulip.roads.at(-1)?.end);
    }

    // Behind, there is less room above the bottom of the tulip, so those roads are shorter.
    expect(ends).toEqual([
      { x: 60, y: 0 },
      { x: -60, y: 0 },
      { x: 42, y: -42 },
      { x: -42, y: -42 },
      { x: 25, y: 25 },
      { x: -25, y: 25 },
    ]);
  });

  it('takes a direction when a road ends near it, not only on it', () => {
    // The way out points 20° right of straight on: too close, so the new road goes right.
    const tulip: Tulip = {
      ...defaultTulip(90),
      track: { ...defaultTulip(90).track, roadOut: roadTowards(20) },
    };

    expect(newEnd(tulip)).toEqual({ x: 60, y: 0 });
  });

  it('leaves a direction free when the nearest road is far enough', () => {
    // The way out points 25° right of straight on: straight on is still free.
    const tulip: Tulip = {
      ...defaultTulip(90),
      track: { ...defaultTulip(90).track, roadOut: roadTowards(25) },
    };

    expect(newEnd(tulip)).toEqual({ x: 0, y: -60 });
  });

  it('does not count a road that ends on the junction', () => {
    const tulip: Tulip = { ...defaultTulip(90), roads: [road({ x: 0, y: 0 })] };

    expect(newEnd(tulip)).toEqual({ x: 0, y: -60 });
  });

  it('goes where it is farthest from every road when no direction is free', () => {
    // Every direction has a road 10° from it, but behind right, whose road is 15° away.
    const roads = [10, 100, -80, 55, -35, 150, -125].map(roadTowards);
    const tulip: Tulip = { ...defaultTulip(90), roads };

    expect(newEnd(tulip)).toEqual({ x: 25, y: 25 });
  });
});
