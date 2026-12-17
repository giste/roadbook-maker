// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { readEntry, writeEntries } from './safe-storage';

/** Throws as the browser does when storage is blocked. */
function blocked(): never {
  throw new Error('SecurityError');
}

describe('readEntry', () => {
  it('returns the entry', () => {
    const storage = { getItem: (key: string) => (key === 'a' ? 'text' : null) };

    expect(readEntry(() => storage, 'a')).toBe('text');
    expect(readEntry(() => storage, 'b')).toBeNull();
  });

  it('returns null when reading throws', () => {
    expect(readEntry(() => ({ getItem: blocked }), 'a')).toBeNull();
  });

  it('returns null when accessing the storage throws', () => {
    expect(readEntry(blocked, 'a')).toBeNull();
  });
});

describe('writeEntries', () => {
  it('runs the writes and returns ok', () => {
    let written = false;

    expect(writeEntries(() => (written = true)).ok).toBe(true);
    expect(written).toBe(true);
  });

  it('returns storageUnavailable when a write throws', () => {
    expect(writeEntries(blocked)).toEqual({ ok: false, error: { kind: 'storageUnavailable' } });
  });
});
