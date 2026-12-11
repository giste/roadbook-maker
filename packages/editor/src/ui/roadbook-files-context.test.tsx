// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { FakeRoadbookFiles } from '../test/fake-roadbook-files';
import { RoadbookFilesProvider, useRoadbookFiles } from './roadbook-files-context';

describe('useRoadbookFiles', () => {
  it('returns the files of the nearest RoadbookFilesProvider', () => {
    const files = new FakeRoadbookFiles();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <RoadbookFilesProvider files={files}>{children}</RoadbookFilesProvider>
    );

    const { result } = renderHook(() => useRoadbookFiles(), { wrapper });

    expect(result.current).toBe(files);
  });

  it('throws when there is no RoadbookFilesProvider', () => {
    expect(() => renderHook(() => useRoadbookFiles())).toThrow(
      'useRoadbookFiles() must be used inside a RoadbookFilesProvider',
    );
  });
});
