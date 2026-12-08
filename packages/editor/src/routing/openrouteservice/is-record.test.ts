// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { isRecord } from './is-record';

describe('isRecord', () => {
  it.each([{}, { error: 'message' }])('accepts a plain object (%j)', (value) => {
    expect(isRecord(value)).toBe(true);
  });

  it.each([null, undefined, [], [1, 2], 'text', 42, true])('rejects %j', (value) => {
    expect(isRecord(value)).toBe(false);
  });
});
