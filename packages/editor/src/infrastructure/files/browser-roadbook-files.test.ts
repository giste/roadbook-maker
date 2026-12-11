// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { browserRoadbookFiles } from './browser-roadbook-files';

describe('save', () => {
  // jsdom has no object URLs, so the tests give their own. Each test file has its own jsdom,
  // so they do not reach other files.
  const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:roadbook');
  const revokeObjectURL = vi.fn<(url: string) => void>();
  let clicked: HTMLAnchorElement[];

  beforeEach(() => {
    vi.useFakeTimers();
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    clicked = [];
    // jsdom cannot download: record the clicked links instead.
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push(this);
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
  });

  it('downloads the text as a JSON file with the given name', async () => {
    browserRoadbookFiles.save('roadbook.json', '{"version":1}');

    const [blob] = createObjectURL.mock.calls[0] ?? [];
    expect(blob?.type).toBe('application/json');
    expect(await blob?.text()).toBe('{"version":1}');
    expect(clicked).toHaveLength(1);
    expect(clicked[0]?.href).toBe('blob:roadbook');
    expect(clicked[0]?.download).toBe('roadbook.json');
  });

  it('frees the file once the download has started', () => {
    browserRoadbookFiles.save('roadbook.json', '{}');
    expect(revokeObjectURL).not.toHaveBeenCalled();

    vi.runAllTimers();

    expect(revokeObjectURL).toHaveBeenCalledWith('blob:roadbook');
  });
});

describe('read', () => {
  it('reads the text of the file', async () => {
    const file = new File(['{"version":1}'], 'roadbook.json', { type: 'application/json' });

    expect(await browserRoadbookFiles.read(file)).toEqual({ ok: true, value: '{"version":1}' });
  });

  it('returns unreadable when the browser cannot read the file', async () => {
    const file = new File([''], 'roadbook.json');
    vi.spyOn(file, 'text').mockRejectedValue(new DOMException('Gone', 'NotFoundError'));

    expect(await browserRoadbookFiles.read(file)).toEqual({
      ok: false,
      error: { kind: 'unreadable' },
    });
  });
});
