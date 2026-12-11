// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { FileButton, Group } from '@mantine/core';
import { IconDeviceFloppy, IconFolderOpen } from '@tabler/icons-react';
import { type RoadbookFileError, serializeRoute } from '@roadbook-maker/core';
import { useRef } from 'react';
import { useTranslations } from 'use-intl';

import type { ReadFileError } from '../../ports/roadbook-files';
import { useRouteStore } from '../../state/route-store-context';
import { IconAction } from '../icon-action';
import { useLogger } from '../logger-context';
import { useRoadbookFiles } from '../roadbook-files-context';

/** The name of a saved roadbook file. The browser may ask the user for another one. */
export const ROADBOOK_FILE_NAME = 'roadbook.json';

/** Why a roadbook could not be opened: the file could not be read, or it is not valid. */
export type OpenRoadbookError = ReadFileError | RoadbookFileError;

/** Props of {@link RoadbookFileActions}. */
export interface RoadbookFileActionsProps {
  /** Called once a file's roadbook replaced the one being edited. */
  readonly onOpened: () => void;
  /** Called when a file could not be opened; the roadbook being edited is kept. */
  readonly onOpenFailed: (error: OpenRoadbookError) => void;
}

/**
 * The title bar's buttons to open a roadbook file and to save the roadbook as one.
 *
 * Open picks a JSON file and gives its text to the route store; Save downloads the route as
 * a file, and is disabled while there is no route.
 */
export function RoadbookFileActions({ onOpened, onOpenFailed }: RoadbookFileActionsProps) {
  const t = useTranslations('roadbookFile');
  const logger = useLogger();
  const files = useRoadbookFiles();
  const route = useRouteStore((state) => state.route);
  const openRoadbook = useRouteStore((state) => state.openRoadbook);
  // Clears the file input after each pick, so picking the same file again opens it again.
  const resetFileInput = useRef<() => void>(null);

  async function open(file: File) {
    const read = await files.read(file);
    const opened = read.ok ? openRoadbook(read.value) : read;
    resetFileInput.current?.();
    if (!opened.ok) {
      logger.warn('Roadbook file could not be opened', opened.error.kind);
      onOpenFailed(opened.error);
      return;
    }
    logger.info('Roadbook file opened');
    onOpened();
  }

  function save() {
    files.save(ROADBOOK_FILE_NAME, serializeRoute(route));
  }

  return (
    <Group gap="xs">
      <FileButton
        accept="application/json,.json"
        resetRef={resetFileInput}
        onChange={(file) => {
          // `open` handles every failure itself, so its promise never rejects.
          if (file !== null) void open(file);
        }}
      >
        {(props) => (
          <IconAction
            label={t('open')}
            icon={IconFolderOpen}
            variant="subtle"
            size="lg"
            {...props}
          />
        )}
      </FileButton>
      <IconAction
        label={t('save')}
        icon={IconDeviceFloppy}
        variant="subtle"
        size="lg"
        disabledReason={route.controlPoints.length === 0 ? t('saveEmpty') : undefined}
        onClick={save}
      />
    </Group>
  );
}
