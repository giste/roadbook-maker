// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * Test helpers of `@giste/logger`, imported from `@giste/logger/testing`. They are kept
 * apart from the main entry point so they never end up in an app's production bundle.
 *
 * @packageDocumentation
 */

import type { Logger, LogLevel } from './logger';

/** A message recorded by {@link FakeLogger}. */
export interface LogEntry {
  readonly level: LogLevel;
  readonly message: string;
  readonly details: readonly unknown[];
}

/**
 * A {@link Logger} that writes nothing and records every message, so that tests can
 * check what was logged.
 */
export class FakeLogger implements Logger {
  /** Every message logged so far, oldest first. */
  readonly entries: LogEntry[] = [];

  debug(message: string, ...details: unknown[]): void {
    this.entries.push({ level: 'debug', message, details });
  }

  info(message: string, ...details: unknown[]): void {
    this.entries.push({ level: 'info', message, details });
  }

  warn(message: string, ...details: unknown[]): void {
    this.entries.push({ level: 'warn', message, details });
  }

  error(message: string, ...details: unknown[]): void {
    this.entries.push({ level: 'error', message, details });
  }
}
