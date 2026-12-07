// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { FakeLogger } from '@giste/logger/testing';
import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';

import { LoggerProvider } from '../ui/logger-context';

/** What {@link renderWithProviders} returns: Testing Library's result, plus the fakes used. */
export interface RenderWithProvidersResult extends RenderResult {
  /** The logger given to the rendered components. */
  readonly logger: FakeLogger;
}

/**
 * Renders a component inside the providers the app gives it in `src/main.tsx`, with fakes:
 * for now, a {@link FakeLogger}.
 *
 * @param ui - The component to render.
 * @returns Testing Library's render result, and the fake logger to check what was logged.
 */
export function renderWithProviders(ui: ReactElement): RenderWithProvidersResult {
  const logger = new FakeLogger();
  const result = render(<LoggerProvider logger={logger}>{ui}</LoggerProvider>);
  return { ...result, logger };
}
