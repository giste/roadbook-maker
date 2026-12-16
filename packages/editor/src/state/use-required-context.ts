// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { type Context, use } from 'react';

/**
 * Returns the value of `context` from the nearest provider above. The context's default is
 * `null`, which means no provider gave it a value.
 *
 * @param hookName - The hook that calls it, for the error message.
 * @param providerName - The provider component the hook needs, for the error message.
 * @throws Error if there is no provider above: a programming error.
 */
export function useRequiredContext<T>(
  context: Context<T | null>,
  hookName: string,
  providerName: string,
): T {
  const value = use(context);
  if (value === null) {
    throw new Error(`${hookName}() must be used inside <${providerName}>`);
  }
  return value;
}
