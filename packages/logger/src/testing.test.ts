// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { FakeLogger } from './testing';

describe('FakeLogger', () => {
  it('records every message with its level and details, in order', () => {
    const logger = new FakeLogger();
    const failure = new Error('timeout');

    logger.debug('d');
    logger.info('i');
    logger.warn('w', { attempt: 2 });
    logger.error('e', failure);

    expect(logger.entries).toEqual([
      { level: 'debug', message: 'd', details: [] },
      { level: 'info', message: 'i', details: [] },
      { level: 'warn', message: 'w', details: [{ attempt: 2 }] },
      { level: 'error', message: 'e', details: [failure] },
    ]);
  });
});
