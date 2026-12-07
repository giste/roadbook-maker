// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { FakeLogger } from '@giste/logger/testing';
import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';

import { I18nProvider } from '../i18n/i18n-provider';
import { type AppLocale, DEFAULT_LOCALE } from '../i18n/locales';
import { LoggerProvider } from '../ui/logger-context';
import { ThemeProvider } from '../ui/theme/theme-provider';

/** Options of {@link renderWithProviders}. */
export interface RenderWithProvidersOptions {
  /** The language of the messages. English if absent. */
  readonly locale?: AppLocale;
}

/** What {@link renderWithProviders} returns: Testing Library's result, plus the fakes used. */
export interface RenderWithProvidersResult extends RenderResult {
  /** The logger given to the rendered components. */
  readonly logger: FakeLogger;
}

/**
 * Renders a component inside the providers the app gives it in `src/main.tsx`, with fakes:
 * a {@link FakeLogger}, the messages of a language, and the real theme. The providers are
 * a Testing Library `wrapper`, so `rerender` keeps them.
 *
 * @param ui - The component to render.
 * @param options - See {@link RenderWithProvidersOptions}.
 * @returns Testing Library's render result, and the fake logger to check what was logged.
 */
export function renderWithProviders(
  ui: ReactElement,
  { locale = DEFAULT_LOCALE }: RenderWithProvidersOptions = {},
): RenderWithProvidersResult {
  const logger = new FakeLogger();

  function Providers({ children }: { children: ReactNode }) {
    return (
      <LoggerProvider logger={logger}>
        <I18nProvider locale={locale}>
          <ThemeProvider>{children}</ThemeProvider>
        </I18nProvider>
      </LoggerProvider>
    );
  }

  const result = render(ui, { wrapper: Providers });
  return { ...result, logger };
}
