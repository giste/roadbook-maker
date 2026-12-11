// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { useFormatter } from 'use-intl';

/**
 * A function that formats a distance, given in metres, as kilometres with two decimals in
 * the app language: `1.23 km` in English, `1,23 km` in Spanish. Two decimals are a hundredth
 * of a kilometre, the step of a rally odometer. Like an odometer, it rounds down: it shows
 * a hundredth only once it has been covered.
 */
export function useFormatDistance(): (metres: number) => string {
  const format = useFormatter();
  return (metres) =>
    // Floored here, in whole tens of metres: the formatter would round to the nearest.
    format.number(Math.floor(metres / 10) / 100, {
      style: 'unit',
      unit: 'kilometer',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
}
