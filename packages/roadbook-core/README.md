# @roadbook-maker/core

The roadbook domain model, the JSON format and the calculations, in pure TypeScript.

## Responsibility

- **Domain** (future): `Roadbook`, `Route`, `ControlPoint`, `Item`, `Tulip`, and the calculations on them (distances, totals, partials).
- **Format** (future): serializing and parsing the roadbook JSON, validation and migrations between format versions.
- **Shared building blocks:** `Result`, for expected failures.

## Roadbook points (planned)

Moved here from AGENTS.md.

- **Control points** define the route.
- **Roadbook items** (`items`) do not change the route. They are projected onto it with `nearestPointOnLine`, which gives the distance from the start (the item's total).
- Types (`type`): `waypoint` (navigation), `note`, `danger`, `fuel`, and so on. The catalogue of types and icons is shared with the Android app (in `roadbook-format`).
- When the route or a point moves, recompute the totals.

## Rules

- **No browser, UI, map or storage code** (AGENTS.md §4). This is enforced, not only reviewed:
  - `tsconfig.json` has no `DOM` types and no automatic `@types`, so `window`, `document`, `fetch` or `console` do not compile.
  - ESLint forbids importing React, Mantine, MapLibre, Konva, Zustand, idb, Dexie and `@roadbook-maker/editor`.
- Other packages import only from `src/index.ts`, never from internal files.
- Aim for full test coverage.

## Public API

| Export                                                      | Description                                                                                                                                                                                                        |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Result<T, E>`, `Ok<T>`, `Err<E>`                           | The outcome of an operation that can fail in an expected way: `{ ok: true, value }` or `{ ok: false, error }`. Check `ok` to narrow it.                                                                            |
| `ok(value)`, `err(error)`                                   | Create a successful or failed `Result`.                                                                                                                                                                            |
| `GeoPoint`, `geoPoint({ lon, lat })`, `GeoPointError`       | A valid position in degrees, with named `lon` and `lat`. Create it with `geoPoint`, which returns `longitudeOutOfRange` or `latitudeOutOfRange` for values outside [-180, 180] and [-90, 90], `NaN` or infinities. |
| `ControlPoint`, `ControlPointId`, `controlPointId(value)`   | A point placed by the user that the route must go through: a branded id (a UUID, created by the editor) and a `GeoPoint`.                                                                                          |
| `addControlPoint`, `moveControlPoint`, `removeControlPoint` | Add a point at the end, move one, or remove one, by id. They take and return `readonly ControlPoint[]` and never change the list they get.                                                                         |

## Design decisions

- **`GeoPoint` is a branded object, not a `[lon, lat]` tuple.** Named fields make the order impossible to mix up (web maps and GeoJSON use `[lon, lat]`, while people and Android usually say lat, lon). The brand means a `GeoPoint` can only come from `geoPoint`, so it is always within range, like a Kotlin value class with an `init` check. Route geometry is `GeoPoint`s too. `[lon, lat]` tuples (GeoJSON, MapLibre, Turf, our JSON format) exist only at the edges: routing adapters, the map layer and the format code convert to and from them.
- **Control points are a plain list for now.** AGENTS.md §4.2 makes `Roadbook` the aggregate that every change goes through; it does not exist yet. These functions move into it when the roadbook is saved (MVP step 6). The core cannot generate UUIDs (no browser or Node APIs), so the editor passes the id in.
- **`Result` is our own type**, not a library: a few lines of plain objects, easy to read, and safe to store in state or compare in tests. A library such as neverthrow may be worth it later if long chains of fallible steps appear.

## Testing

Tests run in Node (no simulated browser), next to the code as `*.test.ts`.

```sh
pnpm --filter @roadbook-maker/core test          # run once
pnpm --filter @roadbook-maker/core exec vitest   # watch mode
```
