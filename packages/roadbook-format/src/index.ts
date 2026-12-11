// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * Public API of `@roadbook-maker/format`: the roadbook JSON format, the contract between
 * Roadbook Maker and Roadbook Navigator. Only `roadbook-core/src/format` imports it.
 *
 * @packageDocumentation
 */

/** The JSON Schema (draft 2020-12) of format version 1. */
export { default as roadbookSchemaV1 } from '../schema/roadbook.v1.schema.json';

/**
 * Example files that are valid for their schema, for tests. Each is named after what it shows
 * and its format version.
 */
export { default as routedRoadbookV1 } from '../fixtures/routed-v1.json';
