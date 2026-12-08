// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * Tells whether `value` is a plain object, so its properties can be read. Used to check
 * response bodies, which come from outside and have an unknown shape.
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
