// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Button, Group, Modal, Text } from '@mantine/core';
import { useTranslations } from 'use-intl';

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
