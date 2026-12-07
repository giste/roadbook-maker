// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import en from './messages/en.json';
import es from './messages/es.json';

/** The messages of a language: nested groups of ICU message strings. */
interface Messages {
  [key: string]: string | Messages;
}

/** Every key of `messages` as a dotted path, such as `app.title`, sorted. */
function keyPaths(messages: Messages, prefix = ''): string[] {
  return Object.entries(messages)
    .flatMap(([key, value]) =>
      typeof value === 'string' ? [prefix + key] : keyPaths(value, `${prefix}${key}.`),
    )
    .sort();
}

describe('messages', () => {
  // English is the reference language (AGENTS.md §8).
  it.each([{ language: 'es', messages: es }])(
    '$language has exactly the keys of en',
    ({ messages }) => {
      expect(keyPaths(messages)).toEqual(keyPaths(en));
    },
  );
});
