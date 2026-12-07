// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import react from '@vitejs/plugin-react';
// Vitest's defineConfig is Vite's, plus the types of the `test` section.
import { defineConfig } from 'vitest/config';

// Vite configuration: https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Bundle Web Workers as ES modules, like MapLibre's worker (see src/ui/map/maplibre-worker.ts).
  worker: { format: 'es' },
  test: {
    // Run tests in jsdom, a simulated browser, so components can render.
    environment: 'jsdom',
    // Runs before every test file.
    setupFiles: ['./src/test-setup.ts'],
  },
});
