// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/** How important a log message is, from least to most. */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/**
 * Writes log messages. Code that logs depends on this interface, never on a concrete
 * logger, so tests can pass a `FakeLogger` (from `@giste/logger/testing`).
 *
 * Each method takes a message and, optionally, details such as an error or an object,
 * which the console shows so that they can be inspected.
 */
export interface Logger {
  /** Detailed information for diagnosing problems, such as timings. */
  debug(message: string, ...details: unknown[]): void;
  /** Something noteworthy happened, such as a document being loaded. */
  info(message: string, ...details: unknown[]): void;
  /** Something unexpected happened, but the app can carry on. */
  warn(message: string, ...details: unknown[]): void;
  /** An operation failed. */
  error(message: string, ...details: unknown[]): void;
}

/** The part of the browser `console` the logger writes to. */
export type ConsoleLike = Pick<Console, LogLevel>;

/** Options of {@link createConsoleLogger}. */
export interface ConsoleLoggerOptions {
  /** Written in brackets before every message, usually the app's name: `[prefix] message`. */
  readonly prefix: string;
  /** The least important level that is written. Messages below it are dropped. */
  readonly minLevel: LogLevel;
  /** Where messages are written. Defaults to the browser console; tests pass a fake one. */
  readonly console?: ConsoleLike;
}

/** The order of the levels, to compare them. */
const LEVEL_RANK: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };

/**
 * Creates a {@link Logger} that writes to the console, with each level going to the
 * console method of the same name (so the browser shows and filters them by level).
 *
 * @param options - The prefix, the least important level written, and optionally the console.
 * @returns A logger that writes `[prefix] message`, followed by the details, for every
 *   message at `minLevel` or above.
 */
export function createConsoleLogger({
  prefix,
  minLevel,
  console: output = globalThis.console,
}: ConsoleLoggerOptions): Logger {
  const writerFor =
    (level: LogLevel) =>
    (message: string, ...details: unknown[]): void => {
      if (LEVEL_RANK[level] < LEVEL_RANK[minLevel]) return;
      output[level](`[${prefix}] ${message}`, ...details);
    };

  return {
    debug: writerFor('debug'),
    info: writerFor('info'),
    warn: writerFor('warn'),
    error: writerFor('error'),
  };
}
