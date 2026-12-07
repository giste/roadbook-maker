// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { AppLocale } from './locales';
import en from './messages/en.json';
import es from './messages/es.json';

/**
 * The messages of each language, as ICU message strings grouped by area. English is the
 * reference: `messages.test.ts` checks that every language has exactly its keys.
 */
export const MESSAGES: Record<AppLocale, typeof en> = { en, es };
