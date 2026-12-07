// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { hasLocale } from 'use-intl';

/** The languages the app is translated into (AGENTS.md §8). */
export const LOCALES = ['en', 'es'] as const;

/** One of {@link LOCALES}. */
export type AppLocale = (typeof LOCALES)[number];

/** The language used when the browser prefers none of {@link LOCALES}. */
export const DEFAULT_LOCALE: AppLocale = 'en';

/**
 * Chooses the app's language from the browser's preferred languages.
 *
 * @param preferredLanguages - Language tags in order of preference, such as
 *   `navigator.languages` (`['es-ES', 'en']`).
 * @returns The first supported language, matched by its primary subtag (`es-AR` is `es`),
 *   or {@link DEFAULT_LOCALE}.
 */
export function chooseLocale(preferredLanguages: readonly string[]): AppLocale {
  for (const tag of preferredLanguages) {
    const language = tag.split('-')[0]?.toLowerCase();
    if (hasLocale(LOCALES, language)) return language;
  }
  return DEFAULT_LOCALE;
}
