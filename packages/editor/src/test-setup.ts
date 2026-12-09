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

// jsdom has no matchMedia, which Mantine uses to read the system color scheme. This stub
// matches no media query, so tests see the light scheme. It has only what Mantine uses.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }),
});

// jsdom has no ResizeObserver either, which Mantine's ScrollArea uses. This stub never
// reports a size change, which is right: jsdom does no layout.
class ResizeObserverStub {
  observe(): void {
    // Nothing to observe without layout.
  }
  unobserve(): void {
    // Nothing to stop.
  }
  disconnect(): void {
    // Nothing to stop.
  }
}
window.ResizeObserver = ResizeObserverStub;

afterEach(() => {
  // Remove what each test rendered, so the next test starts with an empty page.
  cleanup();
  FakeMapLibreMap.reset();
});
