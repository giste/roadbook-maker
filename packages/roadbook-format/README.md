# @roadbook-maker/format

The roadbook JSON format: the versioned contract between Roadbook Maker, which writes the files, and [Roadbook Navigator](https://github.com/giste/roadbook-navigator), which imports them (AGENTS.md §5).

## Responsibility

- **The JSON Schema** of each format version, in `schema/` (draft 2020-12): `roadbook.v1.schema.json`.
- **Example files** (fixtures) that are valid for their schema, in `fixtures/`, for the tests of both apps: `routed-v1.json`, a fully routed roadbook with a waypoint of each status and a tulip drawn by the user.
- **The [changelog](CHANGELOG.md)** of the format.
- Later: the catalogue of item types and icons shared with the Android app.

It holds data, not logic: parsing, validation, serializing and migrations live in `roadbook-core/src/format`.

## Rules

- **It depends on nothing** (AGENTS.md §4).
- **Only `roadbook-core/src/format` imports it.** ESLint enforces this for every other folder (the domain, the editor), so the domain never knows about the JSON.
- **Any change to the format needs the user's approval** (AGENTS.md rule 10), and comes with a schema update, a new version and a migration if it is incompatible, updated fixtures and a changelog entry.

## Public API

Through `src/index.ts`, as imported JSON:

- `roadbookSchemaV1`: the schema of version 1.
- `routedRoadbookV1`: the fixture `routed-v1.json`.
