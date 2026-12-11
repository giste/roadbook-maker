// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

// Entry point: starts React inside the #root element of index.html.

// Mantine's base styles, before any component styles.
import '@mantine/core/styles.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import './ui/map/maplibre-worker';

import { App } from './app';
import { I18nProvider } from './i18n/i18n-provider';
import { chooseLocale } from './i18n/locales';
import { browserRoadbookFiles } from './infrastructure/files/browser-roadbook-files';
import { createAppLogger } from './infrastructure/logging/app-logger';
import { browserApiKeyStorage } from './infrastructure/storage/api-key-storage';
import { browserSettingsStorage } from './infrastructure/storage/settings-storage';
import { checkApiKey } from './routing/check-api-key';
import { createRoutingService } from './routing/create-routing-service';
import { ApiKeyProvider } from './ui/api-key-context';
import { type KeyChecker, KeyCheckerProvider } from './ui/key-checker-context';
import { LoggerProvider } from './ui/logger-context';
import { RoadbookFilesProvider } from './ui/roadbook-files-context';
import { RoutingServiceProvider } from './ui/routing-service-context';
import { ThemeProvider } from './ui/theme/theme-provider';
import { createRouteStore } from './state/route-store';
import { RouteStoreProvider } from './state/route-store-context';
import { createSettingsStore } from './state/settings-store';
import { SettingsStoreProvider } from './state/settings-store-context';

const rootElement = document.getElementById('root');
if (rootElement === null) {
  // A programming error, not an expected failure: index.html always has #root.
  throw new Error('Missing #root element in index.html');
}

// The language follows the browser. Choosing it in the settings comes later.
const locale = chooseLocale(navigator.languages);
// Tells the browser and screen readers the page's language (index.html says "en").
document.documentElement.lang = locale;

// API keys are checked with the real provider before they are saved.
const keyChecker: KeyChecker = {
  check: (providerId, apiKey) => checkApiKey(createRoutingService(providerId, apiKey)),
};

// The route the user is editing. New control points and waypoints get UUIDs.
const routeStore = createRouteStore({ newId: () => crypto.randomUUID() });

// The user's settings, read from localStorage now and saved there on every change.
const settingsStore = createSettingsStore(browserSettingsStorage);

createRoot(rootElement).render(
  // StrictMode runs extra checks during development to reveal common bugs.
  <StrictMode>
    <LoggerProvider logger={createAppLogger()}>
      <I18nProvider locale={locale}>
        <SettingsStoreProvider store={settingsStore}>
          <ThemeProvider>
            <ApiKeyProvider storage={browserApiKeyStorage}>
              <KeyCheckerProvider checker={keyChecker}>
                <RoutingServiceProvider createService={createRoutingService}>
                  <RouteStoreProvider store={routeStore}>
                    <RoadbookFilesProvider files={browserRoadbookFiles}>
                      <App />
                    </RoadbookFilesProvider>
                  </RouteStoreProvider>
                </RoutingServiceProvider>
              </KeyCheckerProvider>
            </ApiKeyProvider>
          </ThemeProvider>
        </SettingsStoreProvider>
      </I18nProvider>
    </LoggerProvider>
  </StrictMode>,
);
