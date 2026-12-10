// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * Makes a new unique id, such as a UUID, for a new control point or waypoint. It is a port
 * (AGENTS.md §4): the app gives `crypto.randomUUID`, and the tests give ids they can predict.
 */
export type IdGenerator = () => string;
