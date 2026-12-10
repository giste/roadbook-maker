// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Button, Group, Modal, Text } from '@mantine/core';
import { useTranslations } from 'use-intl';

/** Props of {@link ConfirmRemoveWaypointModal}. */
export interface ConfirmRemoveWaypointModalProps {
  /** Whether the dialog is open. */
  readonly opened: boolean;
  /** Called when the user confirms: remove the point and its waypoint. */
  readonly onConfirm: () => void;
  /** Called when the user cancels, or closes the dialog. */
  readonly onCancel: () => void;
}

/**
 * Asks before removing a control point that is a waypoint, since its waypoint (and later
 * its tulip and notes) goes with it.
 */
export function ConfirmRemoveWaypointModal({
  opened,
  onConfirm,
  onCancel,
}: ConfirmRemoveWaypointModalProps) {
  const t = useTranslations('confirmRemoveWaypoint');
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
