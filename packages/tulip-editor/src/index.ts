// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * Public API of `@roadbook-maker/tulip-editor`: the React components that draw and edit a
 * waypoint's tulip, on a Konva canvas.
 *
 * Other packages import only from here, never from internal files.
 *
 * @packageDocumentation
 */

// Which road of a tulip is selected: a type of core's, passed on for the components' props.
export type { RoadRef } from '@roadbook-maker/core';
export { type TulipColors, TulipView, type TulipViewProps } from './tulip-view';
export { RoadTypeIcon, type RoadTypeIconProps } from './road-type-icon';
