// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { err, ok, type Result } from '@roadbook-maker/core';

import type { KeyStorageError } from '../infrastructure/storage/api-key-storage';
import type { RoutingProviderId } from '../routing/routing-providers';
import type { ApiKeyStorage } from '../ui/api-key-context';

/**
 * An {@link ApiKeyStorage} kept in memory, for tests. It records where each key was saved,
 * and can be made to fail as when the browser blocks storage.
 */
export class FakeApiKeyStorage implements ApiKeyStorage {
  /** The saved key of each provider; a provider with no entry has no key. */
  readonly keys = new Map<RoutingProviderId, string>();
  /** The `remember` of the last save, or `null` if nothing was saved. */
  remember: boolean | null = null;
  /** When `true`, `save` and `clear` fail with `storageUnavailable` and change nothing. */
  blocked = false;

  /** @param keys - The keys that are already saved when the test starts. */
  constructor(keys: Partial<Record<RoutingProviderId, string>> = {}) {
    for (const [providerId, key] of Object.entries(keys)) {
      // Object.entries types its keys as string; they come from a record of provider ids.
      this.keys.set(providerId as RoutingProviderId, key);
    }
  }

  load(providerId: RoutingProviderId): string | null {
    return this.keys.get(providerId) ?? null;
  }

  save(
    providerId: RoutingProviderId,
    key: string,
    remember: boolean,
  ): Result<void, KeyStorageError> {
    if (this.blocked) return err({ kind: 'storageUnavailable' });
    this.keys.set(providerId, key);
    this.remember = remember;
    return ok(undefined);
  }

  clear(providerId: RoutingProviderId): Result<void, KeyStorageError> {
    if (this.blocked) return err({ kind: 'storageUnavailable' });
    this.keys.delete(providerId);
    return ok(undefined);
  }
}
