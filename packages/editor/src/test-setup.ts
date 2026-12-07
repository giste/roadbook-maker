// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

// Setup for every test file of the editor (see vite.config.ts).

import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Adds DOM matchers such as toBeInTheDocument() to Vitest's expect.
import '@testing-library/jest-dom/vitest';

// Remove what each test rendered, so the next test starts with an empty page.
afterEach(() => {
  cleanup();
});
