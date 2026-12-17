// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Logger } from '@giste/logger';
import { type ReactNode, useCallback } from 'react';
import { type IntlError, IntlProvider } from 'use-intl';

import type { AppLocale } from './locales';
import { MESSAGES } from './messages';

interface I18nProviderProps {
  locale: AppLocale;
  /** Where translation errors go. A prop, not `useLogger()`: i18n does not import the UI. */
  logger: Logger;
  children: ReactNode;
}

/**
 * Gives components the messages of `locale`, for `useTranslations()`, and formats
 * numbers and dates in it. A missing or broken message is logged, and its key is shown.
 */
export function I18nProvider({ locale, logger, children }: I18nProviderProps) {
  // useCallback keeps the same function between renders. A new one would make use-intl
  // build new translators, and components that depend on them would redo their work.
  const logError = useCallback(
    (error: IntlError) => {
      logger.error('Translation error', error);
    },
    [logger],
  );

  return (
    <IntlProvider locale={locale} messages={MESSAGES[locale]} onError={logError}>
      {children}
    </IntlProvider>
  );
}
