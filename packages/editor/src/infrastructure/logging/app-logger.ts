// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

// The editor's logging policy (AGENTS.md §7.3): which levels are written, and the prefix.

import { createConsoleLogger, type Logger, type LogLevel } from '@giste/logger';

import { readEntry } from '../storage/safe-storage';

/**
 * The localStorage entry that turns on debug logging in the production build. To turn it
 * on, run `localStorage.setItem('roadbook-maker.debug', 'true')` in the browser console and
 * reload; to turn it off, remove the entry.
 */
export const DEBUG_STORAGE_KEY = 'roadbook-maker.debug';

/**
 * Chooses the least important level to write: everything in development or when the user
 * turned on debug logging, otherwise only warnings and errors.
 *
 * @param options - Whether this is the development server, and whether debug logging is on.
 * @returns `'debug'` or `'warn'`.
 */
export function chooseLogLevel(options: {
  readonly isDevelopment: boolean;
  readonly debugEnabled: boolean;
}): LogLevel {
  return options.isDevelopment || options.debugEnabled ? 'debug' : 'warn';
}

/**
 * Tells whether the user turned on debug logging ({@link DEBUG_STORAGE_KEY} is `'true'`).
 *
 * Reading localStorage can throw, for example when the browser blocks storage. That must
 * not stop the app from starting, so any failure counts as "off".
 *
 * @param getStorage - Gives the storage to read. Defaults to the browser's localStorage;
 *   tests pass a fake one. It is a function because merely accessing `localStorage` can throw.
 * @returns `true` only if the entry exists and is `'true'`.
 */
export function isDebugEnabled(
  getStorage: () => Pick<Storage, 'getItem'> = () => localStorage,
): boolean {
  return readEntry(getStorage, DEBUG_STORAGE_KEY) === 'true';
}

/**
 * Creates the editor's logger: messages are prefixed with `roadbook-maker`, and the level
 * follows {@link chooseLogLevel}.
 *
 * @returns The logger to provide to the whole app (see `src/main.tsx`).
 */
export function createAppLogger(): Logger {
  return createConsoleLogger({
    prefix: 'roadbook-maker',
    minLevel: chooseLogLevel({
      isDevelopment: import.meta.env.DEV,
      debugEnabled: isDebugEnabled(),
    }),
  });
}
