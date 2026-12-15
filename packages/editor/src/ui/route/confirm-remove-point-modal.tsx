// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Button, Group, Modal, Text } from '@mantine/core';
import { useTranslations } from 'use-intl';

/** What removing a point loses, besides the point itself. */
export interface PointRemovalLosses {
  /** Its waypoint, one the user made or accepted (and later its tulip and notes). */
  readonly waypoint: boolean;
  /**
   * The changes the user made by hand to the line of a segment next to it, which is routed
   * again or goes with the point.
   */
  readonly edits: boolean;
}

/** Props of {@link ConfirmRemovePointModal}. */
export interface ConfirmRemovePointModalProps {
  /** Whether the dialog is open. */
  readonly opened: boolean;
  /** What would be lost, which the dialog names. */
  readonly losses: PointRemovalLosses;
  /** Called when the user confirms: remove the point, with what goes with it. */
  readonly onConfirm: () => void;
  /** Called when the user cancels, or closes the dialog. */
  readonly onCancel: () => void;
}

/**
 * Asks before removing a point when something the user made goes with it: its waypoint, the
 * changes they made by hand to the route next to it, or both.
 */
export function ConfirmRemovePointModal({
  opened,
  losses,
  onConfirm,
  onCancel,
}: ConfirmRemovePointModalProps) {
  const t = useTranslations('confirmRemovePoint');
  let message = t('waypoint');
  if (losses.edits) message = losses.waypoint ? t('waypointAndEdits') : t('edits');
  return (
    <Modal
      opened={opened}
      onClose={onCancel}
      title={losses.waypoint ? t('titleWaypoint') : t('titlePoint')}
      withCloseButton={false}
    >
      <Text>{message}</Text>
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
