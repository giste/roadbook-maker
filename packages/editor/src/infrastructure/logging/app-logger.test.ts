// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { chooseLogLevel, DEBUG_STORAGE_KEY, isDebugEnabled } from './app-logger';

describe('chooseLogLevel', () => {
  it.each([
    { isDevelopment: true, debugEnabled: false, expected: 'debug' },
    { isDevelopment: true, debugEnabled: true, expected: 'debug' },
    { isDevelopment: false, debugEnabled: true, expected: 'debug' },
    { isDevelopment: false, debugEnabled: false, expected: 'warn' },
  ])(
    'with isDevelopment $isDevelopment and debugEnabled $debugEnabled, returns $expected',
    ({ isDevelopment, debugEnabled, expected }) => {
      expect(chooseLogLevel({ isDevelopment, debugEnabled })).toBe(expected);
    },
  );
});

describe('isDebugEnabled', () => {
  /** A storage that holds only the given entries. */
  const storageWith = (entries: Record<string, string>) => ({
    getItem: (key: string) => entries[key] ?? null,
  });

  it('returns true when the debug entry is "true"', () => {
    expect(isDebugEnabled(() => storageWith({ [DEBUG_STORAGE_KEY]: 'true' }))).toBe(true);
  });

  it('returns false when there is no debug entry', () => {
    expect(isDebugEnabled(() => storageWith({}))).toBe(false);
  });

  it('returns false when the debug entry has another value', () => {
    expect(isDebugEnabled(() => storageWith({ [DEBUG_STORAGE_KEY]: 'yes' }))).toBe(false);
  });

  it('returns false when reading the storage throws', () => {
    const blockedStorage = {
      getItem: (): string | null => {
        throw new Error('Storage is blocked');
      },
    };

    expect(isDebugEnabled(() => blockedStorage)).toBe(false);
  });

  it('returns false when accessing the storage throws', () => {
    expect(
      isDebugEnabled(() => {
        throw new Error('Access denied');
      }),
    ).toBe(false);
  });
});
