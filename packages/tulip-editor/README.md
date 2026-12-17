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

| Export                               | Description                                                                                                                                                                                                                                                  |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `TulipView({ tulip, width, color })` | Draws a tulip, read-only. The canvas (200 × 135 canvas units, see core's `TULIP_CANVAS`) is scaled to `width` pixels. The other roads are drawn first, then the track on top. For now every road is a plain track, and handles are joined by straight lines. |
| `TulipViewProps`                     | Its props. `color` is a CSS colour from the app's theme: the package has no theme of its own (AGENTS.md §7.1).                                                                                                                                               |

Inside the package, `roadPoints(road)` turns a road into the flat list of points Konva draws, from the canvas's top-left corner, as Roadbook Navigator's `canvasPoints` does.

## Testing

Tests run in jsdom (`vitest.config.ts`). jsdom has no canvas of its own, so `@napi-rs/canvas` (a dev dependency) gives it a real one: Konva runs as in the browser, and the tests look at the shapes it holds (`Konva.stages`, `stage.find('Line')`) instead of at pixels.
