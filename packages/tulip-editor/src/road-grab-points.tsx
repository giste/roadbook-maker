// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { CanvasPoint, Road, RoadRef } from '@roadbook-maker/core';

import { GrabPoint } from './grab-point';
import { handlesOnCanvas, roadEndOnCanvas } from './road-points';
import type { HandleRef, RoadEnd, RoadPointRef } from './tulip-edits';

export interface RoadGrabPointsProps {
  /** The selected road, as it is drawn now. */
  readonly road: Road;
  /** Which road of the tulip it is. */
  readonly roadRef: RoadRef;
  /** The stage's scale, pixels per canvas unit, so the grab points keep their size on screen. */
  readonly scale: number;
  /** The colour of the dots on the ends, and of the outline of those on the handles. */
  readonly fill: string;
  /** The colour of the outline of the dots on the ends, and of those on the handles. */
  readonly stroke: string;
  /** Keeps a grab point where it may go, in pixels on the stage. */
  readonly dragBound: (point: CanvasPoint) => CanvasPoint;
  /** Called while the user drags the point `target`, with where it is, in canvas units. */
  readonly onMove: (target: RoadPointRef, point: CanvasPoint) => void;
  /** Called when the user drops the point `target`, with where, in canvas units. */
  readonly onDrop: (target: RoadPointRef, point: CanvasPoint) => void;
  /** The index of the selected handle, which has a ring around its grab point; null: none. */
  readonly selectedHandle: number | null;
  /** Called with the index of the handle whose grab point the user taps, to select it. */
  readonly onSelectHandle?: (handle: number) => void;
  /** Called when the user double-taps the handle `target`, to remove it. */
  readonly onRemoveHandle?: (target: HandleRef) => void;
}

/**
 * The grab points of the selected road: one on each end the user can move, and one on each of
 * its handles, with the colours swapped so they can be told from the ends. The way out always
 * starts at the junction, so it has one only on its end; the other roads have one on each end.
 * Tapping a handle's grab point selects it, and double-tapping it asks to remove it.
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
  selectedHandle,
  onSelectHandle,
  onRemoveHandle,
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
      {/* Handles have no ids, and their order is the road's, so the index is the key. */}
      {handlesOnCanvas(road).map((position, handle) => (
        <GrabPoint
          key={`handle-${String(handle)}`}
          position={position}
          scale={scale}
          fill={stroke}
          stroke={fill}
          dragBound={dragBound}
          onMove={(point) => {
            onMove({ road: roadRef, handle }, point);
          }}
          onDrop={(point) => {
            onDrop({ road: roadRef, handle }, point);
          }}
          selected={handle === selectedHandle}
          onTap={() => {
            onSelectHandle?.(handle);
          }}
          onDoubleTap={() => {
            onRemoveHandle?.({ road: roadRef, handle });
          }}
        />
      ))}
    </>
  );
}
