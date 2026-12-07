// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Logger } from '@giste/logger';
import { createContext, type ReactNode, use } from 'react';

/** The logger given to every component below a {@link LoggerProvider}. */
const LoggerContext = createContext<Logger | null>(null);

/** Props of {@link LoggerProvider}. */
export interface LoggerProviderProps {
  /** The logger that components below get from {@link useLogger}. */
  readonly logger: Logger;
  readonly children: ReactNode;
}

/**
 * Gives a logger to every component inside it. The app provides the real logger
 * (`src/main.tsx`); tests provide a `FakeLogger`.
 */
export function LoggerProvider({ logger, children }: LoggerProviderProps) {
  return <LoggerContext value={logger}>{children}</LoggerContext>;
}

/**
 * Returns the logger of the nearest {@link LoggerProvider}.
 *
 * @throws Error if there is no `LoggerProvider` above: a programming error.
 */
export function useLogger(): Logger {
  const logger = use(LoggerContext);
  if (logger === null) {
    throw new Error('useLogger() must be used inside a LoggerProvider');
  }
  return logger;
}
