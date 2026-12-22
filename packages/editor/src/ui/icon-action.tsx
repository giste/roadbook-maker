// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { ActionIcon, type ActionIconProps, Tooltip } from '@mantine/core';
import type { ComponentType, CSSProperties } from 'react';

/** Props of {@link IconAction}: those of Mantine's `ActionIcon`, with a label and an icon. */
export interface IconActionProps extends Omit<ActionIconProps, 'children' | 'disabled'> {
  /** What the action does: its accessible name and its tooltip, already translated. */
  readonly label: string;
  /**
   * The icon: a component of `@tabler/icons-react`, such as `IconTrash`, or any icon component
   * that takes a `style`, such as tulip-editor's road type icons.
   */
  readonly icon: ComponentType<{ readonly style?: CSSProperties }>;
  /** Called when the action is used, unless it is disabled. */
  readonly onClick: () => void;
  /**
   * Why the action cannot be used now, already translated. When given, the action is
   * disabled and its tooltip says why.
   */
  readonly disabledReason?: string;
}

/** When the tooltip opens: on hover and on keyboard focus, not on touch. */
const TOOLTIP_EVENTS = { hover: true, focus: true, touch: false };

/**
 * An icon button, as the button rule asks (editor README, Buttons): an `ActionIcon` with an
 * accessible name and a tooltip of the same text, `light` unless another variant is given.
 *
 * The tooltip opens on hover and on focus. A disabled action stays focusable and shows its
 * reason in the tooltip. It uses `data-disabled` rather than `disabled`, as Mantine
 * recommends for buttons with a tooltip: a disabled button gets no pointer or focus events,
 * so its tooltip would never open. `aria-disabled` tells screen readers it is disabled, and
 * the tooltip is its description.
 */
export function IconAction({
  label,
  icon: IconComponent,
  onClick,
  disabledReason,
  variant = 'light',
  ...props
}: IconActionProps) {
  const disabled = disabledReason !== undefined;

  return (
    // Mantine's tooltips open only on hover by default; on focus too, for keyboard users.
    <Tooltip label={disabled ? disabledReason : label} events={TOOLTIP_EVENTS}>
      <ActionIcon
        {...props}
        variant={variant}
        aria-label={label}
        aria-disabled={disabled || undefined}
        data-disabled={disabled || undefined}
        onClick={() => {
          if (!disabled) onClick();
        }}
      >
        {/* Mantine's recommended way to size an icon to its ActionIcon. */}
        <IconComponent style={{ width: '70%', height: '70%' }} />
      </ActionIcon>
    </Tooltip>
  );
}
