// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { useTranslations } from 'use-intl';

import { ConfirmModal } from '../confirm-modal';

/** Props of {@link ConfirmMovePointModal}. */
export interface ConfirmMovePointModalProps {
  /** Whether the dialog is open. */
  readonly opened: boolean;
  /** Called when the user confirms: move the point, and route its segments again. */
  readonly onConfirm: () => void;
  /** Called when the user cancels, or closes the dialog: the point stays where it was. */
  readonly onCancel: () => void;
}

/**
 * Asks before moving a control point next to a segment whose line the user changed by hand:
 * moving it routes that segment again, which discards those changes.
 */
export function ConfirmMovePointModal({ opened, onConfirm, onCancel }: ConfirmMovePointModalProps) {
  const t = useTranslations('confirmMovePoint');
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
