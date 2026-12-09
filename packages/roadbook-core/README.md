# @roadbook-maker/core

The roadbook domain model, the JSON format and the calculations, in pure TypeScript.

## Responsibility

- **Domain:** `ControlPoint` and `Route` (with its segments) exist; `Roadbook`, `Item`, `Tulip` and the calculations on them (distances, totals, partials) come later.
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

| Export                                                                                                    | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Result<T, E>`, `Ok<T>`, `Err<E>`                                                                         | The outcome of an operation that can fail in an expected way: `{ ok: true, value }` or `{ ok: false, error }`. Check `ok` to narrow it.                                                                                                                                                                                                                                                                                                                                                                              |
| `ok(value)`, `err(error)`                                                                                 | Create a successful or failed `Result`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `GeoPoint`, `geoPoint({ lon, lat })`, `GeoPointError`                                                     | A valid position in degrees, with named `lon` and `lat`. Create it with `geoPoint`, which returns `longitudeOutOfRange` or `latitudeOutOfRange` for values outside [-180, 180] and [-90, 90], `NaN` or infinities.                                                                                                                                                                                                                                                                                                   |
| `ControlPoint`, `ControlPointId`, `controlPointId(value)`                                                 | A point placed by the user that the route must go through: a branded id (a UUID, created by the editor), a `GeoPoint` and, if it is a waypoint, its `waypoint`.                                                                                                                                                                                                                                                                                                                                                      |
| `Waypoint`, `WaypointId`, `waypointId(value)`, `createWaypoint(id)`                                       | A point of the route marked as a roadbook entry: a branded id (a UUID, created by the editor) and `needsReview`, set when the user should check it again (for example after its point moved). `createWaypoint` makes one that needs no review. It keeps its id when it moves with its point; its distances are computed, not stored.                                                                                                                                                                                 |
| `RoutePoint`                                                                                              | A point of a segment's line as the router placed it (a calculated point): its `position` and, if it is a waypoint, its `waypoint`. It has no id: the line is replaced when its segment is routed again. The first and last points of a line meet the control points and never carry a waypoint; a waypoint there belongs to the control point.                                                                                                                                                                       |
| `Route`, `Segment`, `EMPTY_ROUTE`                                                                         | The control points in order and the segments between them (`segments[i]` joins points `i` and `i + 1`). A segment has its line (`geometry`, a list of `RoutePoint`), or `null` while it needs routing.                                                                                                                                                                                                                                                                                                               |
| `addControlPoint(route, point)`, `moveControlPoint(route, id, position)`, `removeControlPoint(route, id)` | Change the points and mark only the touched segments as needing routing: adding one, the segment from the last point to it; moving one, the segments before and after it; removing one in between, a new segment from the previous point to the next (removing the first or last takes its segment). The other segments are kept as the same objects. An unknown id returns the same route.                                                                                                                          |
| `pendingSegments(route)`, `SegmentEnds`                                                                   | The segments that need routing, as the control points at their ends (`{ from, to }`), in route order.                                                                                                                                                                                                                                                                                                                                                                                                                |
| `setSegmentGeometry(route, ends, geometry)`                                                               | Gives a segment its line (the router's `GeoPoint`s, made into route points with no waypoint), only if it still exists, still needs routing, and both ends still have the same id and position; otherwise it returns the same route, so an answer for a route that changed meanwhile is ignored.                                                                                                                                                                                                                      |
| `setWaypoint(route, at, waypoint)`, `removeWaypoint(route, id)`, `RoutePointRef`                          | Mark a point as a waypoint, or turn it back into a plain point. `at` is a `RoutePointRef`: a control point by id, or a calculated point by segment and index, used right away and never stored, since indexes change with the route. Only the inner points of a routed line can be waypoints (the ends belong to the control points). Setting a waypoint on a point that already has one, or on no point, returns the same route, so a tulip is never replaced by mistake. Only the touched segment is a new object. |

## Design decisions

- **`GeoPoint` is a branded object, not a `[lon, lat]` tuple.** Named fields make the order impossible to mix up (web maps and GeoJSON use `[lon, lat]`, while people and Android usually say lat, lon). The brand means a `GeoPoint` can only come from `geoPoint`, so it is always within range, like a Kotlin value class with an `init` check. Route geometry is made of `GeoPoint`s too, inside `RoutePoint`s. `[lon, lat]` tuples (GeoJSON, MapLibre, Turf, our JSON format) exist only at the edges: routing adapters, the map layer and the format code convert to and from them.
- **The route is routed by segment, and segments keep their lines.** A change marks only the segments it touches as needing routing (`geometry: null`), so everything else on the route (waypoints and tulips on its points, totals, hand edits of the line) survives. Answers are matched to their segment by both ends' id and position, with no extra ids.
- **A waypoint is part of the point it sits on.** `RoutePoint` and `ControlPoint` have an optional `waypoint`, so moving or deleting a point moves or deletes its waypoint, and the distance to a waypoint is the length of the line up to its point. There is no `isWaypoint` flag next to it, which could disagree with the data, and no separate list of waypoints that could point at a point that no longer exists. Plain calculated points need no ids; only the waypoint has one, which it keeps when it moves with its point.
- **`Route` comes before `Roadbook`.** AGENTS.md §4.2 makes `Roadbook` the aggregate that every change goes through; it does not exist yet. The route functions become part of it when the roadbook is saved (MVP step 7). The core cannot generate UUIDs (no browser or Node APIs), so the editor passes the ids in.
- **`Result` is our own type**, not a library: a few lines of plain objects, easy to read, and safe to store in state or compare in tests. A library such as neverthrow may be worth it later if long chains of fallible steps appear.

## Testing

Tests run in Node (no simulated browser), next to the code as `*.test.ts`.

```sh
pnpm --filter @roadbook-maker/core test          # run once
pnpm --filter @roadbook-maker/core exec vitest   # watch mode
```
