// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Result } from '@roadbook-maker/core';

import type { RoutingProviderId } from '../routing/routing-providers';

/** Why the key could not be saved or removed. */
export type KeyStorageError = { readonly kind: 'storageUnavailable' };

/**
 * Where API keys are kept between visits, one per provider. It is a port (AGENTS.md §4): the
 * app uses the browser storage (`src/infrastructure/storage/api-key-storage.ts`); tests use
 * fakes.
 */
export interface ApiKeyStorage {
  /** Reads a provider's saved key, or `null` if there is none or it cannot be read. */
  load(providerId: RoutingProviderId): string | null;
  /** Saves a provider's key on this device (`remember`) or only for this session. */
  save(
    providerId: RoutingProviderId,
    key: string,
    remember: boolean,
  ): Result<void, KeyStorageError>;
  /** Removes a provider's saved key. */
  clear(providerId: RoutingProviderId): Result<void, KeyStorageError>;
}
