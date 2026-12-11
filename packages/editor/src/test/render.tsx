// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { FakeLogger } from '@giste/logger/testing';
import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import type { StoreApi } from 'zustand';

import { I18nProvider } from '../i18n/i18n-provider';
import { type AppLocale, DEFAULT_LOCALE } from '../i18n/locales';
import { ApiKeyProvider } from '../ui/api-key-context';
import { KeyCheckerProvider } from '../ui/key-checker-context';
import { LoggerProvider } from '../ui/logger-context';
import { RoadbookFilesProvider } from '../ui/roadbook-files-context';
import { RoutingServiceProvider } from '../ui/routing-service-context';
import { createRouteStore, type RouteState } from '../state/route-store';
import { RouteStoreProvider } from '../state/route-store-context';
import { ThemeProvider } from '../ui/theme/theme-provider';
import { FakeApiKeyStorage } from './fake-api-key-storage';
import { FakeKeyChecker } from './fake-key-checker';
import { FakeRoadbookFiles } from './fake-roadbook-files';
import { FakeRoutingServices } from './fake-routing-services';

/** Options of {@link renderWithProviders}. */
export interface RenderWithProvidersOptions {
  /** The language of the messages. English if absent. */
  readonly locale?: AppLocale;
  /** Where the API key is kept. An empty {@link FakeApiKeyStorage} if absent. */
  readonly apiKeyStorage?: FakeApiKeyStorage;
  /** What checks API keys. A {@link FakeKeyChecker} that finds every key valid if absent. */
  readonly keyChecker?: FakeKeyChecker;
  /** The routing services. A {@link FakeRoutingServices} if absent. */
  readonly routingServices?: FakeRoutingServices;
  /** The route store. A new, empty one, with UUIDs, if absent. */
  readonly routeStore?: StoreApi<RouteState>;
  /** Where roadbook files are saved and read. A {@link FakeRoadbookFiles} if absent. */
  readonly roadbookFiles?: FakeRoadbookFiles;
}

/** What {@link renderWithProviders} returns: Testing Library's result, plus the fakes used. */
export interface RenderWithProvidersResult extends RenderResult {
  /** The logger given to the rendered components. */
  readonly logger: FakeLogger;
  /** The storage of the API key, to check what was saved. */
  readonly apiKeyStorage: FakeApiKeyStorage;
  /** The key checker, to check which keys were checked. */
  readonly keyChecker: FakeKeyChecker;
  /** The routing services, to check and answer route requests. */
  readonly routingServices: FakeRoutingServices;
  /** The route store, to check or set the route. */
  readonly routeStore: StoreApi<RouteState>;
  /** The roadbook files, to check what was saved or make reading fail. */
  readonly roadbookFiles: FakeRoadbookFiles;
}

/**
 * Renders a component inside the providers the app gives it in `src/main.tsx`, with fakes:
 * a {@link FakeLogger}, the messages of a language, the real theme, a {@link FakeApiKeyStorage},
 * a {@link FakeKeyChecker}, {@link FakeRoutingServices}, a new route store and
 * {@link FakeRoadbookFiles}. The providers are a Testing Library `wrapper`, so `rerender` keeps
 * them.
 *
 * @param ui - The component to render.
 * @param options - See {@link RenderWithProvidersOptions}.
 * @returns Testing Library's render result, and the fakes to check what was logged, saved or
 *   checked.
 */
export function renderWithProviders(
  ui: ReactElement,
  {
    locale = DEFAULT_LOCALE,
    apiKeyStorage = new FakeApiKeyStorage(),
    keyChecker = new FakeKeyChecker(),
    routingServices = new FakeRoutingServices(),
    routeStore = createRouteStore({ newId: () => crypto.randomUUID() }),
    roadbookFiles = new FakeRoadbookFiles(),
  }: RenderWithProvidersOptions = {},
): RenderWithProvidersResult {
  const logger = new FakeLogger();

  function Providers({ children }: { children: ReactNode }) {
    return (
      <LoggerProvider logger={logger}>
        <I18nProvider locale={locale}>
          <ThemeProvider>
            <ApiKeyProvider storage={apiKeyStorage}>
              <KeyCheckerProvider checker={keyChecker}>
                <RoutingServiceProvider createService={routingServices.create}>
                  <RouteStoreProvider store={routeStore}>
                    <RoadbookFilesProvider files={roadbookFiles}>{children}</RoadbookFilesProvider>
                  </RouteStoreProvider>
                </RoutingServiceProvider>
              </KeyCheckerProvider>
            </ApiKeyProvider>
          </ThemeProvider>
        </I18nProvider>
      </LoggerProvider>
    );
  }

  const result = render(ui, { wrapper: Providers });
  return {
    ...result,
    logger,
    apiKeyStorage,
    keyChecker,
    routingServices,
    routeStore,
    roadbookFiles,
  };
}
