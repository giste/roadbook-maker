// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { Result } from '@roadbook-maker/core';

/** Why a file the user picked could not be read. */
export type ReadFileError = { readonly kind: 'unreadable' };

/**
 * Where roadbook files are saved and read: the user's own files (AGENTS.md §1.1). It is a port
 * (AGENTS.md §4): the app uses the browser's download and file reading
 * (`src/infrastructure/files/browser-roadbook-files.ts`); tests use fakes.
 */
export interface RoadbookFiles {
  /**
   * Gives the user a file with this text, as a download: the browser saves it in the
   * downloads folder, or asks where, depending on its settings.
   */
  save(fileName: string, text: string): void;
  /** Reads the text of a file the user picked, as UTF-8. */
  read(file: Blob): Promise<Result<string, ReadFileError>>;
}
