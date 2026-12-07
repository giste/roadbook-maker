// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

// Tells use-intl our languages and the shape of our messages, so that a message key
// that does not exist in en.json is a type error.

import type { AppLocale } from './locales';
import type en from './messages/en.json';

declare module 'use-intl' {
  interface AppConfig {
    Locale: AppLocale;
    Messages: typeof en;
  }
}
