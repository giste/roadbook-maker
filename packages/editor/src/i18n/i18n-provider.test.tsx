// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { screen } from '@testing-library/react';
import { useLocale, useTranslations } from 'use-intl';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../test/render';

/** Shows the locale it receives. */
function CurrentLocale() {
  return <p>{useLocale()}</p>;
}

/** Asks for a message that does not exist. */
function MissingMessage() {
  const t = useTranslations();
  // @ts-expect-error -- not a key of en.json, on purpose: typed keys reject it.
  return <p>{t('missing')}</p>;
}

describe('I18nProvider', () => {
  it('gives its children the locale', () => {
    renderWithProviders(<CurrentLocale />);

    expect(screen.getByText('en')).toBeInTheDocument();
  });

  it('logs a missing message and shows its key instead', () => {
    const { logger } = renderWithProviders(<MissingMessage />);

    expect(screen.getByText('missing')).toBeInTheDocument();
    expect(logger.entries.map((entry) => entry.message)).toContain('Translation error');
  });
});
