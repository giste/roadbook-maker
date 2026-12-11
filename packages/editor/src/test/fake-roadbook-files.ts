// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { ok, type Result } from '@roadbook-maker/core';

import type { ReadFileError, RoadbookFiles } from '../ports/roadbook-files';

/**
 * A {@link RoadbookFiles} for tests: it records every file saved, and reads a file's real text
 * unless the test sets `readResult`.
 */
export class FakeRoadbookFiles implements RoadbookFiles {
  /** Every file saved, in order. */
  readonly saved: { fileName: string; text: string }[] = [];
  /** What every read answers, instead of the file's text, when set. */
  readResult: Result<string, ReadFileError> | undefined;

  save(fileName: string, text: string): void {
    this.saved.push({ fileName, text });
  }

  async read(file: Blob): Promise<Result<string, ReadFileError>> {
    return this.readResult ?? ok(await file.text());
  }
}
