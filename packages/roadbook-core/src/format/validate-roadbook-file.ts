// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { roadbookSchemaV1 } from '@roadbook-maker/format';
import { Ajv2020 } from 'ajv/dist/2020';

import type { RoadbookFileV1 } from './roadbook-file-v1';

// One Ajv instance, and the schema compiled once, when the module is first imported: compiling
// is slow, and validating with the compiled function is fast.
const ajv = new Ajv2020();
const validateV1 = ajv.compile<RoadbookFileV1>(roadbookSchemaV1);

/**
 * Checks untrusted data, such as a parsed file, against the JSON Schema of format version 1.
 *
 * It checks only what the schema can say. The rules between fields (one segment fewer than
 * control points, waypoint indexes inside their line…) are checked when the file is turned
 * into a route.
 *
 * @param data - Any value, usually what `JSON.parse` returned.
 * @returns True if the schema accepts it; TypeScript then knows it is a `RoadbookFileV1`.
 */
export function isRoadbookFileV1(data: unknown): data is RoadbookFileV1 {
  return validateV1(data);
}
