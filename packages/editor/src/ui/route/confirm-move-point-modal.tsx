// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Button, Group, Modal, Text } from '@mantine/core';
import { useTranslations } from 'use-intl';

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
    <Modal opened={opened} onClose={onCancel} title={t('title')} withCloseButton={false}>
      <Text>{t('message')}</Text>
      <Group justify="flex-end" mt="md">
        <Button variant="default" onClick={onCancel}>
          {t('cancel')}
        </Button>
        {/* The main action of the dialog, in the error role: the user confirms losing work
            (editor README, Buttons). */}
        <Button color="error" onClick={onConfirm}>
          {t('confirm')}
        </Button>
      </Group>
    </Modal>
  );
}
