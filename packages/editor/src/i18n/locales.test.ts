// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { type AppLocale, chooseLocale } from './locales';

describe('chooseLocale', () => {
  it.each<{ preferred: string[]; expected: AppLocale }>([
    { preferred: ['es'], expected: 'es' },
    { preferred: ['es-ES', 'en'], expected: 'es' },
    { preferred: ['es-AR'], expected: 'es' },
    { preferred: ['ES-es'], expected: 'es' },
    { preferred: ['en-GB', 'es'], expected: 'en' },
    { preferred: ['fr-FR', 'es-ES'], expected: 'es' },
    { preferred: ['fr-FR', 'de'], expected: 'en' },
    { preferred: [], expected: 'en' },
  ])('with $preferred, chooses $expected', ({ preferred, expected }) => {
    expect(chooseLocale(preferred)).toBe(expected);
  });
});
