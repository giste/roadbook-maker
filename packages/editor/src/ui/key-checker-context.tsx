// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { createContext, type ReactNode, use } from 'react';

import type { KeyCheck } from '../routing/check-api-key';
import type { RoutingProviderId } from '../routing/routing-providers';

/**
 * Checks a provider's API key before it is saved. The app asks the real provider
 * (`src/main.tsx`); tests use a fake, so they make no network calls.
 */
export interface KeyChecker {
  /**
   * Checks a key with the provider.
   *
   * @returns What the check found out. It never rejects.
   */
  check(providerId: RoutingProviderId, apiKey: string): Promise<KeyCheck>;
}

/** The key checker given to every component below a {@link KeyCheckerProvider}. */
const KeyCheckerContext = createContext<KeyChecker | null>(null);

/** Props of {@link KeyCheckerProvider}. */
export interface KeyCheckerProviderProps {
  /** The checker that components below get from {@link useKeyChecker}. */
  readonly checker: KeyChecker;
  readonly children: ReactNode;
}

/** Gives a key checker to every component inside it. */
export function KeyCheckerProvider({ checker, children }: KeyCheckerProviderProps) {
  return <KeyCheckerContext value={checker}>{children}</KeyCheckerContext>;
}

/**
 * Returns the key checker of the nearest {@link KeyCheckerProvider}.
 *
 * @throws Error if there is no `KeyCheckerProvider` above: a programming error.
 */
export function useKeyChecker(): KeyChecker {
  const checker = use(KeyCheckerContext);
  if (checker === null) {
    throw new Error('useKeyChecker() must be used inside a KeyCheckerProvider');
  }
  return checker;
}
