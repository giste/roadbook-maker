# Roadbook format changelog

Every change to the roadbook JSON format, newest first. A change that older files or readers cannot handle needs a new `version` and a migration (AGENTS.md §5).

## Version 1 (in progress)

The first version: not released yet, so it may still change.

- `version`: `1`.
- `route`: the control points (`id`, `position`, optional `waypoint`) and the segments between them, one fewer than the control points. A routed segment has its `geometry` (positions from its first control point to its last one) and the `waypoints` on the line's inner points, by `index`. A segment that needs routing has `geometry: null` and the `keptWaypoints` it will place on its new line, with their positions.
- A waypoint has an `id`, a `status` (`proposed`, `confirmed` or `needsReview`) and `automatic` (true for those the editor adds at the ends of the route).
- `waypoints`: every waypoint in route order, proposed ones included, with its `number`, `id`, `position`, `total` and `fromPrevious` in metres, rounded down to tens of metres (`null` when a segment before it is not routed). Precomputed for apps that only read the roadbook; the editor recomputes them from the route.
- Positions are `[longitude, latitude]` in degrees, with an optional elevation in metres. Ids are UUIDs in lower case. Unknown fields are rejected.
