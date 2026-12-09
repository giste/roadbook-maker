// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import type { ControlPointId } from '@roadbook-maker/core';

/**
 * What the user has selected on the map, or `null` for nothing. `kind` says what it is, so
 * TypeScript narrows the rest from it. Roadbook items will be another kind, to edit their
 * tulips.
 */
export type Selection = { readonly kind: 'controlPoint'; readonly id: ControlPointId } | null;
