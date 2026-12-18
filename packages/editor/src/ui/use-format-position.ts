// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { GeoPoint } from '@roadbook-maker/core';
import { useFormatter, useTranslations } from 'use-intl';

/** Thousandths of a minute in a degree. */
const THOUSANDTHS_PER_DEGREE = 60_000;

/** Decimals of the minutes: 3, about 2 m on the ground, as rally GPS devices show. */
const MINUTE_DECIMALS = 3;

/** A position's latitude and longitude, each as text. */
export interface FormattedPosition {
  readonly latitude: string;
  readonly longitude: string;
}

/**
 * Splits an angle, in degrees and not negative, into whole degrees and minutes. It rounds the
 * whole angle to the thousandth of a minute first, so minutes that round up to 60 carry into
 * the degrees: 40.9999999° is 41°00.000', not 40°60.000'.
 */
function degreesAndMinutes(angle: number): { degrees: number; minutes: number } {
  const thousandths = Math.round(angle * THOUSANDTHS_PER_DEGREE);
  return {
    degrees: Math.floor(thousandths / THOUSANDTHS_PER_DEGREE),
    minutes: (thousandths % THOUSANDTHS_PER_DEGREE) / 1000,
  };
}

/**
 * A function that formats a position as rally GPS devices show it, as Roadbook Navigator does:
 * degrees and minutes with three decimals, and the hemisphere instead of a sign, in the app
 * language: `40°36.635'N` and `3°42.879'W` in English, `40°36,635'N` and `3°42,879'O` in Spanish.
 */
export function useFormatPosition(): (position: GeoPoint) => FormattedPosition {
  const t = useTranslations('coordinates');
  const format = useFormatter();

  const text = (angle: number) => {
    const { degrees, minutes } = degreesAndMinutes(Math.abs(angle));
    return {
      degrees,
      minutes: format.number(minutes, {
        minimumIntegerDigits: 2,
        minimumFractionDigits: MINUTE_DECIMALS,
        maximumFractionDigits: MINUTE_DECIMALS,
        useGrouping: false,
      }),
    };
  };

  return ({ lat, lon }) => ({
    latitude: t(lat < 0 ? 'south' : 'north', text(lat)),
    longitude: t(lon < 0 ? 'west' : 'east', text(lon)),
  });
}
