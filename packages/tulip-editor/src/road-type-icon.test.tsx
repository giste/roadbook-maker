// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { RoadType } from '@roadbook-maker/core';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { RoadTypeIcon } from './road-type-icon';

afterEach(cleanup);

/** Renders the icon of `type`, and returns its `<svg>`. */
function renderIcon(type: RoadType): SVGSVGElement {
  const { container } = render(<RoadTypeIcon type={type} />);
  const svg = container.querySelector('svg');
  if (svg === null) throw new Error('No icon was rendered');
  return svg;
}

describe('RoadTypeIcon', () => {
  it('runs the road from corner to corner, turned 45° about the centre', () => {
    expect(renderIcon('track').querySelector('g')?.getAttribute('transform')).toBe(
      'rotate(45 12 12)',
    );
  });

  it('is a decorative 24 × 24 icon in the current text colour', () => {
    const svg = renderIcon('track');

    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(svg.getAttribute('width')).toBe('24');
    expect(svg.getAttribute('stroke')).toBe('currentColor');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
  });

  // At three quarters of a tulip's size: a track 6 units wide is 4.5 in the icon.
  it.each<{ type: RoadType; width: string; dash: string | null }>([
    { type: 'track', width: '4.5', dash: null },
    { type: 'smallTrack', width: '3', dash: null },
    { type: 'lowVisibilityTrack', width: '3', dash: '11.25 3.75 3.75 3.75' },
    { type: 'offTrack', width: '3', dash: '3.75 3.75' },
  ])('shows a $type as a line $width wide', ({ type, width, dash }) => {
    const lines = renderIcon(type).querySelectorAll('line');

    expect(lines).toHaveLength(1);
    expect(lines[0]?.getAttribute('stroke-width')).toBe(width);
    expect(lines[0]?.getAttribute('stroke-dasharray') ?? null).toBe(dash);
    expect(lines[0]?.getAttribute('x1')).toBe('12');
    expect(lines[0]?.getAttribute('x2')).toBe('12');
  });

  it('shows a tarmac road as its two edges, 4.5 apart, open at the ends', () => {
    const svg = renderIcon('tarmacRoad');

    const edges = [...svg.querySelectorAll('line')];
    expect(edges.map((edge) => edge.getAttribute('x1'))).toEqual(['9.75', '14.25']);
    expect(edges.map((edge) => edge.getAttribute('stroke-width'))).toEqual(['1.5', '1.5']);
    expect(svg.querySelector('rect')).toBeNull();
  });

  it('shows a dual carriageway as its see-through centre line between edges 6 apart', () => {
    const [centre, ...edges] = renderIcon('dualCarriageway').querySelectorAll('line');

    expect(centre?.getAttribute('x1')).toBe('12');
    expect(centre?.getAttribute('stroke-opacity')).toBe('0.5');
    expect(edges.map((edge) => edge.getAttribute('x1'))).toEqual(['9', '15']);
  });

  it('takes the size and style it is given', () => {
    const { container } = render(
      <RoadTypeIcon type="track" style={{ width: '70%', height: '70%' }} />,
    );

    const style = container.querySelector('svg')?.style;
    expect(style?.width).toBe('70%');
    expect(style?.height).toBe('70%');
  });
});
