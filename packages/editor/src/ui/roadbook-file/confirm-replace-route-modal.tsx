// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { useTranslations } from 'use-intl';

import { ConfirmModal } from '../confirm-modal';

/** Props of {@link ConfirmReplaceRouteModal}. */
export interface ConfirmReplaceRouteModalProps {
  /** Whether the dialog is open. */
  readonly opened: boolean;
  /** Called when the user confirms: open the file in place of the route. */
  readonly onConfirm: () => void;
  /** Called when the user cancels, or closes the dialog. */
  readonly onCancel: () => void;
}

/**
 * Asks before opening a roadbook file while a route is drawn, since the file's route
 * replaces it.
 */
export function ConfirmReplaceRouteModal({
  opened,
  onConfirm,
  onCancel,
}: ConfirmReplaceRouteModalProps) {
  const t = useTranslations('roadbookFile.confirmReplace');
  return (
    <ConfirmModal
      opened={opened}
      title={t('title')}
      message={t('message')}
      confirmLabel={t('confirm')}
      cancelLabel={t('cancel')}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
