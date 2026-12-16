// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Button, Group, Modal, Text } from '@mantine/core';

/** Props of {@link ConfirmModal}. */
export interface ConfirmModalProps {
  /** Whether the dialog is open. */
  readonly opened: boolean;
  /** The question the dialog asks. */
  readonly title: string;
  /** What happens if the user confirms. */
  readonly message: string;
  /** The text of the button that confirms, a verb such as "Remove". */
  readonly confirmLabel: string;
  /** The text of the button that cancels. */
  readonly cancelLabel: string;
  /** Called when the user confirms. */
  readonly onConfirm: () => void;
  /** Called when the user cancels, or closes the dialog. */
  readonly onCancel: () => void;
}

/**
 * A dialog that asks the user to confirm an action that loses work, with Cancel and the
 * action's own button. Escape and a click outside it cancel.
 */
export function ConfirmModal({
  opened,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  return (
    <Modal opened={opened} onClose={onCancel} title={title} withCloseButton={false}>
      <Text>{message}</Text>
      <Group justify="flex-end" mt="md">
        <Button variant="default" onClick={onCancel}>
          {cancelLabel}
        </Button>
        {/* The main action of the dialog, in the error role: the user confirms losing work
            (editor README, Buttons). */}
        <Button color="error" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </Group>
    </Modal>
  );
}
