// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Logger } from '@giste/logger';
import type { ReactNode } from 'react';
import type { StoreApi } from 'zustand';

import { I18nProvider } from './i18n/i18n-provider';
import type { AppLocale } from './i18n/locales';
import type { ApiKeyStorage } from './ports/api-key-storage';
import type { RoadbookFiles } from './ports/roadbook-files';
import type { RouteState } from './state/route-store';
import { RouteStoreProvider } from './state/route-store-context';
import type { SettingsState } from './state/settings-store';
import { SettingsStoreProvider } from './state/settings-store-context';
import { ApiKeyProvider } from './ui/api-key-context';
import { type KeyChecker, KeyCheckerProvider } from './ui/key-checker-context';
import { LoggerProvider } from './ui/logger-context';
import { RoadbookFilesProvider } from './ui/roadbook-files-context';
import { type RoutingServiceFactory, RoutingServiceProvider } from './ui/routing-service-context';
import { ThemeProvider } from './ui/theme/theme-provider';

/**
 * What the app needs from outside: the real services in `src/main.tsx`, fakes in tests
 * (`renderWithProviders`).
 */
export interface AppDependencies {
  readonly logger: Logger;
  /** The language of the messages. */
  readonly locale: AppLocale;
  readonly settingsStore: StoreApi<SettingsState>;
  /** Where the API keys are kept. */
  readonly apiKeyStorage: ApiKeyStorage;
  /** What checks an API key before it is saved. */
  readonly keyChecker: KeyChecker;
  readonly createRoutingService: RoutingServiceFactory;
  readonly routeStore: StoreApi<RouteState>;
  /** Where roadbook files are saved and read. */
  readonly roadbookFiles: RoadbookFiles;
}

/** Props of {@link AppProviders}. */
export interface AppProvidersProps {
  readonly dependencies: AppDependencies;
  readonly children: ReactNode;
}

/**
 * Gives every provider of the app to the components inside it. The logger comes first, so
 * every other provider can log, and the theme comes after the settings it reads.
 */
export function AppProviders({ dependencies, children }: AppProvidersProps) {
  const {
    logger,
    locale,
    settingsStore,
    apiKeyStorage,
    keyChecker,
    createRoutingService,
    routeStore,
    roadbookFiles,
  } = dependencies;
  return (
    <LoggerProvider logger={logger}>
      <I18nProvider locale={locale} logger={logger}>
        <SettingsStoreProvider store={settingsStore}>
          <ThemeProvider>
            <ApiKeyProvider storage={apiKeyStorage}>
              <KeyCheckerProvider checker={keyChecker}>
                <RoutingServiceProvider createService={createRoutingService}>
                  <RouteStoreProvider store={routeStore}>
                    <RoadbookFilesProvider files={roadbookFiles}>{children}</RoadbookFilesProvider>
                  </RouteStoreProvider>
                </RoutingServiceProvider>
              </KeyCheckerProvider>
            </ApiKeyProvider>
          </ThemeProvider>
        </SettingsStoreProvider>
      </I18nProvider>
    </LoggerProvider>
  );
}
