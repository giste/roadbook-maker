// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { err, ok } from '@roadbook-maker/core';

import type { RoadbookFiles } from '../../ports/roadbook-files';

/**
 * Saves and reads roadbook files with the APIs that every supported browser has: a download
 * to save, and the `File` from a file input to read (AGENTS.md §3).
 *
 * The File System Access API, which can save back to the file that was opened, is only in
 * Chromium-based browsers; it may come later, with this as the fallback.
 */
export const browserRoadbookFiles: RoadbookFiles = {
  save(fileName, text) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    // A link with `download` saves its target as a file instead of opening it. It does not
    // need to be in the page to be clicked.
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    // Free the file's memory once the click has started the download.
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 0);
  },

  async read(file) {
    try {
      return ok(await file.text());
    } catch {
      // The file was removed or changed after it was picked, or the browser cannot read it.
      return err({ kind: 'unreadable' });
    }
  },
};
