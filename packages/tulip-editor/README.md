# @roadbook-maker/tulip-editor

React components that draw a waypoint's tulip and let the user edit it, on a [Konva](https://konvajs.org/) canvas (with react-konva).

## Responsibility

Drawing a tulip and turning the user's gestures on it into a new tulip. The tulip model and its rules (`Tulip`, `Road`, `defaultTulip`, …) live in `@roadbook-maker/core`.

The components are **controlled**: they get the tulip to draw as a prop, and report a changed tulip through a callback. They keep no tulip of their own and know nothing of the editor app: its stores, the map, storage or translations. The editor decides what to do with a change (a store action) and where to show the component.

## Dependencies

- `@roadbook-maker/core`, for the tulip model.
- **Peer dependencies:** `react`, `react-dom`, `konva` and `react-konva`. The app installs them and the package uses the app's copy, so there is only one React. They are also dev dependencies, for the type check and the tests.

ESLint forbids importing the editor app, Zustand, MapLibre and storage libraries here, and forbids `roadbook-core` from importing this package (AGENTS.md §4).

## Public API

So far the package only draws tulips; editing them comes next (roadmap step 13).

| Export                                | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TulipView({ tulip, width, colors })` | Draws a tulip, read-only, in Roadbook Navigator's order: the junction mark (a short line down and to the right of the junction, ending in a dot), the other roads, and on top of them the track, the way in and the way out, which ends in an arrow head. The canvas (200 × 135 canvas units, see core's `TULIP_CANVAS`) is scaled to `width` pixels, and its height keeps the proportions. For now every road is drawn as a plain track, 6 units wide, and handles are joined by straight lines. |
| `TulipViewProps`                      | Its props.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `TulipColors`                         | The colours a tulip is drawn with: `ink`, for the junction mark and the other roads, and `track`, for the way in and the way out with its arrow, so the way to go stands out. They are CSS colours from the app's theme: the package has no theme of its own (AGENTS.md §7.1). Konva draws on a canvas, which cannot read CSS variables, so they must be the colours themselves.                                                                                                                  |

The editor draws each waypoint's tulip in its roadbook row with `TulipView` (`WaypointTulip`, see the editor README's Roadbook section), with the palette's text colour as `ink` and its primary as `track`, as Navigator's app theme style.

Inside the package:

- `roadPoints(road)` (`src/road-points.ts`) turns a road into the flat list of points Konva draws, from the canvas's top-left corner, as Roadbook Navigator's `canvasPoints` does.
- `arrowHead(points)` (`src/road-ends.ts`) gives the three corners of the arrow head at the end of a road, as Navigator draws it: a triangle with 20-unit sides and a 60° tip, its base centred on the road's end, pointing on in the direction of the road's last stretch. When roads become curves, it will follow the curve.

## Testing

Tests run in jsdom (`vitest.config.ts`). jsdom has no canvas of its own, so `@napi-rs/canvas` (a dev dependency) gives it a real one: Konva runs as in the browser, and the tests look at the shapes it holds (`Konva.stages`, `stage.find('Line')`) instead of at pixels.
