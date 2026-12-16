// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { createContext, type ReactNode } from 'react';

import type { RoadbookFiles } from '../ports/roadbook-files';

import { useRequiredContext } from '../state/use-required-context';

/** The roadbook files given to every component below a {@link RoadbookFilesProvider}. */
const RoadbookFilesContext = createContext<RoadbookFiles | null>(null);

/** Props of {@link RoadbookFilesProvider}. */
export interface RoadbookFilesProviderProps {
  /** Where roadbook files are saved and read: the browser's in the app, a fake in tests. */
  readonly files: RoadbookFiles;
  readonly children: ReactNode;
}

/** Gives the roadbook files port to every component inside it. */
export function RoadbookFilesProvider({ files, children }: RoadbookFilesProviderProps) {
  return <RoadbookFilesContext value={files}>{children}</RoadbookFilesContext>;
}

/**
 * Returns the roadbook files port of the nearest {@link RoadbookFilesProvider}.
 *
 * @throws Error if there is no `RoadbookFilesProvider` above: a programming error.
 */
export function useRoadbookFiles(): RoadbookFiles {
  return useRequiredContext(RoadbookFilesContext, 'useRoadbookFiles', 'RoadbookFilesProvider');
}
