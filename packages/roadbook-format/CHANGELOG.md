# Roadbook format changelog

Every change to the roadbook JSON format, newest first. A change that older files or readers cannot handle needs a new `version` and a migration (AGENTS.md §5).

## Version 1 (in progress)

The first version: not released yet, so it may still change.

- `version`: `1`.
- `route`: the control points (`id`, `position`, optional `waypoint`) and the segments between them, one fewer than the control points. A routed segment has its `geometry` (positions from its first control point to its last one) and the `waypoints` on the line's inner points, by `index`. A segment that needs routing has `geometry: null` and the `keptWaypoints` it will place on its new line, with their positions.
- A waypoint has an `id`, a `status` (`proposed`, `confirmed` or `needsReview`) and `automatic` (true for those the editor adds at the ends of the route).
- `waypoints`: every waypoint in route order, proposed ones included, with its `number`, `id`, `position`, `total` and `fromPrevious` in metres, rounded down to tens of metres (`null` when a segment before it is not routed). Precomputed for apps that only read the roadbook; the editor recomputes them from the route.
- A waypoint may have the `tulip` the user drew: its `track` (`roadIn`, `roadOut`) and its other `roads`. A road has an `end`, an optional `start` (absent: at the junction), a `type` (`lowVisibilityTrack`, `offTrack`, `smallTrack`, `track`, `tarmacRoad` or `dualCarriageway`) and the `handles` it passes through, in order. Without `tulip`, the editor shows a default tulip made from the waypoint's turn.
- Each entry of `waypoints` has the `tulip` to draw: the one the user drew, or the default one, so apps that only read the roadbook need not make it; `null` when the turn is unknown because a segment next to it is not routed.
- Tulip points are `[x, y]` in whole canvas units, relative to the junction, with y growing downwards. The canvas is 200 units wide and 135 high, and its junction is at (100, 85) from its top-left corner.
- Positions are `[longitude, latitude]` in degrees, with an optional elevation in metres. Ids are UUIDs in lower case. Unknown fields are rejected.
