// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { KeyCheck } from '../routing/check-api-key';
import type { RoutingProviderId } from '../routing/routing-providers';
import type { KeyChecker } from '../ui/key-checker-context';

/** A {@link KeyChecker} for tests: it answers `result` and records every key it checked. */
export class FakeKeyChecker implements KeyChecker {
  /** What every check answers. */
  result: KeyCheck = 'valid';
  /** The provider and key of every check, in order. */
  readonly checked: { providerId: RoutingProviderId; apiKey: string }[] = [];

  check(providerId: RoutingProviderId, apiKey: string): Promise<KeyCheck> {
    this.checked.push({ providerId, apiKey });
    return Promise.resolve(this.result);
  }
}
