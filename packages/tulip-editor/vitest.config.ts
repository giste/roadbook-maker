// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { defineConfig } from 'vitest/config';

// Vitest configuration of the tulip editor: https://vitest.dev/config/
export default defineConfig({
  test: {
    // Run tests in jsdom, a simulated browser, so components can render.
    environment: 'jsdom',
  },
});
