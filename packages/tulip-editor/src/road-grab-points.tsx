// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { CanvasPoint, Road, RoadRef } from '@roadbook-maker/core';

import { GrabPoint } from './grab-point';
import { roadEndOnCanvas } from './road-points';
import type { RoadEnd, RoadEndRef } from './tulip-edits';

export interface RoadGrabPointsProps {
  /** The selected road, as it is drawn now. */
  readonly road: Road;
  /** Which road of the tulip it is. */
  readonly roadRef: RoadRef;
  /** The stage's scale, pixels per canvas unit, so the grab points keep their size on screen. */
  readonly scale: number;
  /** The colour of the dots, a CSS colour. */
  readonly fill: string;
  /** The colour of their outline, a CSS colour. */
  readonly stroke: string;
  /** Keeps a grab point where it may go, in pixels on the stage. */
  readonly dragBound: (point: CanvasPoint) => CanvasPoint;
  /** Called while the user drags the end `target`, with where it is, in canvas units. */
  readonly onMove: (target: RoadEndRef, point: CanvasPoint) => void;
  /** Called when the user drops the end `target`, with where, in canvas units. */
  readonly onDrop: (target: RoadEndRef, point: CanvasPoint) => void;
}

/**
 * The grab points of the selected road: one on each end the user can move. The way out always
 * starts at the junction, so it has one only on its end; the other roads have one on each end.
 */
export function RoadGrabPoints({
  road,
  roadRef,
  scale,
  fill,
  stroke,
  dragBound,
  onMove,
  onDrop,
}: RoadGrabPointsProps) {
  const movableEnds: RoadEnd[] = roadRef.kind === 'road' ? ['start', 'end'] : ['end'];

  return (
    <>
      {movableEnds.map((end) => (
        <GrabPoint
          key={end}
          position={roadEndOnCanvas(road, end)}
          scale={scale}
          fill={fill}
          stroke={stroke}
          dragBound={dragBound}
          onMove={(point) => {
            onMove({ road: roadRef, end }, point);
          }}
          onDrop={(point) => {
            onDrop({ road: roadRef, end }, point);
          }}
        />
      ))}
    </>
  );
}
