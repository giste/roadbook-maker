// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { useFormatter } from 'use-intl';

/**
 * A function that formats a turn, given in degrees, as whole degrees with their sign in the
 * app language: `+90°` to the right, `-90°` to the left, `0°` straight on.
 */
export function useFormatTurn(): (degrees: number) => string {
  const format = useFormatter();
  return (degrees) => {
    const rounded = Math.round(degrees);
    // -179.9 rounds to -180, the same U-turn as 180: always show it the same way.
    return format.number(rounded === -180 ? 180 : rounded, {
      style: 'unit',
      unit: 'degree',
      unitDisplay: 'narrow',
      signDisplay: 'exceptZero',
    });
  };
}
