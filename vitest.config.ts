// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { defineConfig } from 'vitest/config';

// Vitest configuration for the whole monorepo: https://vitest.dev/guide/projects
// It lets the VS Code Vitest extension, and `pnpm vitest` at the root, find the tests of
// every package. `pnpm test` still runs each package's tests on its own.
export default defineConfig({
  test: {
    // Each folder under packages/ is a project. A package with its own config (the
    // editor's vite.config.ts) uses it; the others use Vitest's defaults.
    projects: ['packages/*'],
  },
});
