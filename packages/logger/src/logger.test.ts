// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { type ConsoleLike, createConsoleLogger, type LogLevel } from './logger';

/** A console that records what it is asked to write. */
class RecordingConsole implements ConsoleLike {
  readonly calls: { level: LogLevel; args: unknown[] }[] = [];

  debug(...args: unknown[]): void {
    this.calls.push({ level: 'debug', args });
  }

  info(...args: unknown[]): void {
    this.calls.push({ level: 'info', args });
  }

  warn(...args: unknown[]): void {
    this.calls.push({ level: 'warn', args });
  }

  error(...args: unknown[]): void {
    this.calls.push({ level: 'error', args });
  }
}

describe('createConsoleLogger', () => {
  it('writes the message with the prefix to the console method of its level', () => {
    const output = new RecordingConsole();
    const logger = createConsoleLogger({ prefix: 'app', minLevel: 'debug', console: output });

    logger.warn('Disk almost full');

    expect(output.calls).toEqual([{ level: 'warn', args: ['[app] Disk almost full'] }]);
  });

  it('passes the details through unchanged', () => {
    const output = new RecordingConsole();
    const logger = createConsoleLogger({ prefix: 'app', minLevel: 'debug', console: output });
    const failure = new Error('timeout');

    logger.error('Request failed', failure, { attempt: 2 });

    expect(output.calls[0]?.args).toEqual(['[app] Request failed', failure, { attempt: 2 }]);
  });

  it.each<{ minLevel: LogLevel; written: LogLevel[] }>([
    { minLevel: 'debug', written: ['debug', 'info', 'warn', 'error'] },
    { minLevel: 'info', written: ['info', 'warn', 'error'] },
    { minLevel: 'warn', written: ['warn', 'error'] },
    { minLevel: 'error', written: ['error'] },
  ])('with minLevel $minLevel, writes only $written', ({ minLevel, written }) => {
    const output = new RecordingConsole();
    const logger = createConsoleLogger({ prefix: 'app', minLevel, console: output });

    logger.debug('d');
    logger.info('i');
    logger.warn('w');
    logger.error('e');

    expect(output.calls.map((call) => call.level)).toEqual(written);
  });
});
