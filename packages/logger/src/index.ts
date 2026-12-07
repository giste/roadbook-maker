// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * Public API of `@giste/logger`: a small logger with levels over the browser console.
 * Test helpers are in `@giste/logger/testing`.
 *
 * @packageDocumentation
 */

export {
  type ConsoleLike,
  type ConsoleLoggerOptions,
  createConsoleLogger,
  type Logger,
  type LogLevel,
} from './logger';
