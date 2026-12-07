// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

// Setup for every test file of the editor (see vite.config.ts).

import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

import { FakeMapLibreMap } from './test/fake-maplibre';

// Adds DOM matchers such as toBeInTheDocument() to Vitest's expect.
import '@testing-library/jest-dom/vitest';

// jsdom has no WebGL, so every test uses a fake MapLibre (see test/fake-maplibre.ts).
vi.mock('maplibre-gl', async () => (await import('./test/fake-maplibre')).fakeMaplibreModule);

afterEach(() => {
  // Remove what each test rendered, so the next test starts with an empty page.
  cleanup();
  FakeMapLibreMap.reset();
});
