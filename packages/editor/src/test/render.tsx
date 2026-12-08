// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { FakeLogger } from '@giste/logger/testing';
import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';

import { I18nProvider } from '../i18n/i18n-provider';
import { type AppLocale, DEFAULT_LOCALE } from '../i18n/locales';
import { ApiKeyProvider } from '../ui/api-key-context';
import { LoggerProvider } from '../ui/logger-context';
import { ThemeProvider } from '../ui/theme/theme-provider';
import { FakeApiKeyStorage } from './fake-api-key-storage';

/** Options of {@link renderWithProviders}. */
export interface RenderWithProvidersOptions {
  /** The language of the messages. English if absent. */
  readonly locale?: AppLocale;
  /** Where the API key is kept. An empty {@link FakeApiKeyStorage} if absent. */
  readonly apiKeyStorage?: FakeApiKeyStorage;
}

/** What {@link renderWithProviders} returns: Testing Library's result, plus the fakes used. */
export interface RenderWithProvidersResult extends RenderResult {
  /** The logger given to the rendered components. */
  readonly logger: FakeLogger;
  /** The storage of the API key, to check what was saved. */
  readonly apiKeyStorage: FakeApiKeyStorage;
}

/**
 * Renders a component inside the providers the app gives it in `src/main.tsx`, with fakes:
 * a {@link FakeLogger}, the messages of a language, the real theme and a {@link FakeApiKeyStorage}. The providers are
 * a Testing Library `wrapper`, so `rerender` keeps them.
 *
 * @param ui - The component to render.
 * @param options - See {@link RenderWithProvidersOptions}.
 * @returns Testing Library's render result, and the fakes to check what was logged or saved.
 */
export function renderWithProviders(
  ui: ReactElement,
  {
    locale = DEFAULT_LOCALE,
    apiKeyStorage = new FakeApiKeyStorage(),
  }: RenderWithProvidersOptions = {},
): RenderWithProvidersResult {
  const logger = new FakeLogger();

  function Providers({ children }: { children: ReactNode }) {
    return (
      <LoggerProvider logger={logger}>
        <I18nProvider locale={locale}>
          <ThemeProvider>
            <ApiKeyProvider storage={apiKeyStorage}>{children}</ApiKeyProvider>
          </ThemeProvider>
        </I18nProvider>
      </LoggerProvider>
    );
  }

  const result = render(ui, { wrapper: Providers });
  return { ...result, logger, apiKeyStorage };
}
