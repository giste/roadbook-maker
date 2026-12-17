// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

// Browser storage that never throws. Any use of `localStorage` or `sessionStorage` can throw,
// even accessing it, for example when the browser blocks storage or it is full. Reading must
// never stop the app, and a failed write is a typed error, not an exception.

import { err, ok, type Result } from '@roadbook-maker/core';

/** A write that failed because the browser blocks storage or it is full. */
export type StorageUnavailable = { readonly kind: 'storageUnavailable' };

/**
 * Reads a storage entry. A storage that cannot be read counts as empty.
 *
 * @param getStorage - Gives the storage. A function, so that a failure to access it is
 *   caught too.
 * @param key - The name of the entry.
 * @returns The entry's text, or `null` if there is none or the storage cannot be read.
 */
export function readEntry(getStorage: () => Pick<Storage, 'getItem'>, key: string): string | null {
  try {
    return getStorage().getItem(key);
  } catch {
    return null;
  }
}

/**
 * Runs writes to storage, and turns a failure into a `storageUnavailable` error.
 *
 * @param write - The writes, for example `() => localStorage.setItem(key, text)`.
 * @returns `ok` once `write` ran, or `storageUnavailable` if it threw.
 */
export function writeEntries(write: () => void): Result<void, StorageUnavailable> {
  try {
    write();
    return ok(undefined);
  } catch {
    return err({ kind: 'storageUnavailable' });
  }
}
