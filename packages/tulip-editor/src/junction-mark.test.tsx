// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { cleanup, render } from '@testing-library/react';
import Konva from 'konva';
import { Layer, Stage } from 'react-konva';
import { afterEach, describe, expect, it } from 'vitest';

import { JunctionMark } from './junction-mark';

afterEach(cleanup);

/** The Konva stage that the last render made. */
function renderedStage(): Konva.Stage {
  const stage = Konva.stages.at(-1);
  if (stage === undefined) throw new Error('No Konva stage was rendered');
  return stage;
}

describe('JunctionMark', () => {
  it('draws a short line down and to the right of the junction, ending in a dot', () => {
    render(
      <Stage width={200} height={135}>
        <Layer>
          <JunctionMark color="#111111" />
        </Layer>
      </Stage>,
    );

    // In canvas units: the junction is at (100, 85).
    const line = renderedStage().findOne<Konva.Line>('Line');
    const dot = renderedStage().findOne<Konva.Circle>('Circle');
    expect(line?.points()).toEqual([100, 85, 115, 100]);
    expect(dot?.position()).toEqual({ x: 115, y: 100 });
    expect(line?.stroke()).toBe('#111111');
    expect(dot?.fill()).toBe('#111111');
  });

  it('does not listen to the pointer', () => {
    render(
      <Stage width={200} height={135}>
        <Layer>
          <JunctionMark color="#111111" />
        </Layer>
      </Stage>,
    );

    const shapes = renderedStage().find('Line, Circle');
    expect(shapes).toHaveLength(2);
    expect(shapes.every((shape) => !shape.listening())).toBe(true);
  });
});
