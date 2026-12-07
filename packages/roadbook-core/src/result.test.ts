// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { err, ok, type Result } from './result';

describe('ok', () => {
  it('creates a successful result holding the value', () => {
    const result = ok(42);

    expect(result).toEqual({ ok: true, value: 42 });
  });
});

describe('err', () => {
  it('creates a failed result holding the error', () => {
    const result = err({ kind: 'network' });

    expect(result).toEqual({ ok: false, error: { kind: 'network' } });
  });
});

describe('Result', () => {
  // A small example of how the rest of the code will use Result.
  function parsePositive(text: string): Result<number, { kind: 'notANumber' | 'notPositive' }> {
    const value = Number(text);
    if (Number.isNaN(value)) return err({ kind: 'notANumber' });
    if (value <= 0) return err({ kind: 'notPositive' });
    return ok(value);
  }

  it('gives access to the value when ok is true', () => {
    const result = parsePositive('7');

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toBe(7);
  });

  it('gives access to the error when ok is false', () => {
    const result = parsePositive('-1');

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('notPositive');
  });
});
