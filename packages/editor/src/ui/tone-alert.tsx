// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { Alert, type AlertProps } from '@mantine/core';

/** How a message is shown: as a success, a warning or an error. */
export type Tone = 'success' | 'warning' | 'error';

/**
 * The theme role of each tone (src/ui/theme/mantine-theme.ts): tertiary is sage, the green;
 * secondary is straw, the amber; error is kriek, the red.
 */
export const TONE_COLOR: Record<Tone, string> = {
  success: 'tertiary',
  warning: 'secondary',
  error: 'error',
};

/** Props of {@link ToneAlert}: those of Mantine's `Alert`, with a tone instead of a color. */
export interface ToneAlertProps extends Omit<AlertProps, 'color' | 'role'> {
  readonly tone: Tone;
}

/**
 * A Mantine `Alert` in the color of its tone. Errors have the `alert` role, which screen
 * readers read out at once; successes and warnings have `status`, read when the reader is
 * free. Every message the app shows in an alert uses it, so they all look and sound alike.
 */
export function ToneAlert({ tone, ...props }: ToneAlertProps) {
  return <Alert color={TONE_COLOR[tone]} role={tone === 'error' ? 'alert' : 'status'} {...props} />;
}
