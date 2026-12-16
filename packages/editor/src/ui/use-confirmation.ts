// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { useState } from 'react';

/** What {@link useConfirmation} returns: an action waiting for the user's answer. */
export interface Confirmation<T> {
  /** Whether the question is open: the dialog's `opened`. */
  readonly opened: boolean;
  /**
   * The value of the last question asked, or `null` before the first. It is kept after the
   * answer, so the dialog does not change its text while it closes.
   */
  readonly asked: T | null;
  /** Asks the user before acting on `value`. */
  readonly ask: (value: T) => void;
  /** The user's yes: acts on the value asked, and closes the question. */
  readonly confirm: () => void;
  /** The user's no: closes the question without acting. */
  readonly cancel: () => void;
}

/**
 * Keeps an action waiting while a confirmation dialog asks the user about it.
 *
 * @param onConfirm - The action, called with the value asked about when the user confirms.
 */
export function useConfirmation<T>(onConfirm: (value: T) => void): Confirmation<T> {
  const [opened, setOpened] = useState(false);
  const [asked, setAsked] = useState<T | null>(null);
  return {
    opened,
    asked,
    ask: (value) => {
      setAsked(value);
      setOpened(true);
    },
    confirm: () => {
      if (opened && asked !== null) onConfirm(asked);
      setOpened(false);
    },
    cancel: () => {
      setOpened(false);
    },
  };
}
