// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../../test/render';
import { DistanceSection } from './distance-section';

describe('DistanceSection', () => {
  it('shows the distances in kilometres with no unit, each named for screen readers', () => {
    renderWithProviders(
      <DistanceSection
        size={135}
        number={3}
        total={12345}
        fromPrevious={1500}
        needsReview={false}
      />,
    );

    expect(screen.getByText('12.34')).toHaveTextContent('Total 12.34');
    expect(screen.getByText('1.50')).toHaveTextContent('From previous 1.50');
  });

  it('says a distance is being calculated while it is not known', () => {
    renderWithProviders(
      <DistanceSection
        size={135}
        number={3}
        total={undefined}
        fromPrevious={undefined}
        needsReview={false}
      />,
    );

    expect(screen.getAllByText('Calculating…')).toHaveLength(2);
  });

  it('shows the number as a button that names the waypoint', () => {
    renderWithProviders(
      <DistanceSection size={135} number={3} total={0} fromPrevious={0} needsReview={false} />,
    );

    expect(screen.getByRole('button', { name: 'Select waypoint 3' })).toHaveTextContent('3');
  });

  it('is highlighted when the waypoint comes soon after the previous one', () => {
    const { rerender } = renderWithProviders(
      <DistanceSection size={135} number={3} total={0} fromPrevious={0} needsReview={false} />,
    );
    // The section is the number button's parent. Its inline style is read as written: jsdom
    // does not resolve CSS variables, so `toHaveStyle` cannot compare them.
    const style = () =>
      screen.getByRole('button', { name: 'Select waypoint 3' }).parentElement?.style;
    expect(style()?.background).toBe('');

    rerender(
      <DistanceSection
        size={135}
        number={3}
        total={0}
        fromPrevious={0}
        needsReview={false}
        comesSoon
      />,
    );
    expect(style()?.background).toBe('var(--beer-tertiary-container)');
    expect(style()?.color).toBe('var(--beer-on-tertiary-container)');
  });

  it('shows a warning when the waypoint needs review', () => {
    const { rerender } = renderWithProviders(
      <DistanceSection size={135} number={3} total={0} fromPrevious={0} needsReview={false} />,
    );
    expect(screen.queryByRole('img', { name: 'Needs review' })).not.toBeInTheDocument();

    rerender(<DistanceSection size={135} number={3} total={0} fromPrevious={0} needsReview />);
    expect(screen.getByRole('img', { name: 'Needs review' })).toBeInTheDocument();
  });
});
