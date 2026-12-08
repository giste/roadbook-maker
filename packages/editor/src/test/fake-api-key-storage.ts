// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { err, ok, type Result } from '@roadbook-maker/core';

import type { KeyStorageError } from '../infrastructure/storage/api-key-storage';
import type { ApiKeyStorage } from '../ui/api-key-context';

/**
 * An {@link ApiKeyStorage} kept in memory, for tests. It records where the key was saved,
 * and can be made to fail as when the browser blocks storage.
 */
export class FakeApiKeyStorage implements ApiKeyStorage {
  /** The saved key, or `null`. */
  key: string | null;
  /** The `remember` of the last save, or `null` if nothing was saved. */
  remember: boolean | null = null;
  /** When `true`, `save` and `clear` fail with `storageUnavailable` and change nothing. */
  blocked = false;

  /** @param key - The key that is already saved when the test starts. */
  constructor(key: string | null = null) {
    this.key = key;
  }

  load(): string | null {
    return this.key;
  }

  save(key: string, remember: boolean): Result<void, KeyStorageError> {
    if (this.blocked) return err({ kind: 'storageUnavailable' });
    this.key = key;
    this.remember = remember;
    return ok(undefined);
  }

  clear(): Result<void, KeyStorageError> {
    if (this.blocked) return err({ kind: 'storageUnavailable' });
    this.key = null;
    return ok(undefined);
  }
}
