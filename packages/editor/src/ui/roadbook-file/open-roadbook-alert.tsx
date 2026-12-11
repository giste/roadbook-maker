// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { useTranslations } from 'use-intl';

import { ToneAlert } from '../tone-alert';
import type { OpenRoadbookError } from './roadbook-file-actions';

/** Props of {@link OpenRoadbookAlert}. */
export interface OpenRoadbookAlertProps {
  /** Why the last file could not be opened, or `null` to show nothing. */
  readonly error: OpenRoadbookError | null;
  /** Called when the user closes the alert. */
  readonly onClose: () => void;
}

/** Tells the user why a roadbook file could not be opened. It stays until it is closed. */
export function OpenRoadbookAlert({ error, onClose }: OpenRoadbookAlertProps) {
  const t = useTranslations('roadbookFile.openFailed');
  if (error === null) return null;

  let message: string;
  switch (error.kind) {
    case 'unreadable':
      message = t('unreadable');
      break;
    case 'unsupportedVersion':
      message = t('unsupportedVersion', { version: error.version });
      break;
    case 'inconsistentRoute':
      message = t('inconsistentRoute');
      break;
    case 'invalidJson':
    case 'invalidFormat':
      // To the user, both mean that the file is not a roadbook.
      message = t('notRoadbook');
      break;
  }

  return (
    <ToneAlert
      tone="error"
      title={t('title')}
      withCloseButton
      closeButtonLabel={t('close')}
      onClose={onClose}
    >
      {message}
    </ToneAlert>
  );
}
