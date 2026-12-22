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

| Export                                                     | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `TulipView(props)`                                         | Draws a tulip, and with `onChange` lets the user edit it. See below.                                                                                                                                                                                                                                                                                                                                                                                                           |
| `TulipViewProps`                                           | Its props: `tulip`, `width`, `colors`, and, to edit, `selectedRoad` and `onSelectRoad`, `selectedHandle` and `onSelectHandle`, and `onChange`.                                                                                                                                                                                                                                                                                                                                 |
| `TulipColors`                                              | The colours a tulip is drawn with: `ink`, for the junction mark and the other roads; `track`, for the way in and the way out with its arrow, so the way to go stands out; and `inkSecondary` and `trackSecondary`, for the centre line of a dual carriageway drawn on each. They are CSS colours from the app's theme: the package has no theme of its own (AGENTS.md §7.1). Konva draws on a canvas, which cannot read CSS variables, so they must be the colours themselves. |
| `RoadTypeIcon({ type, ...svgProps })`, `RoadTypeIconProps` | A 24 × 24 SVG icon of a road type, a diagonal stretch of road drawn as in a tulip, in `currentColor`, for buttons: the editor's road type buttons use it. Tarmac roads and dual carriageways show their edges as two open lines.                                                                                                                                                                                                                                               |
| `RoadRef`                                                  | Which road of a tulip is selected, re-exported from core: `{ kind: 'roadOut' }` or `{ kind: 'road', index }`.                                                                                                                                                                                                                                                                                                                                                                  |

### Drawing

`TulipView` draws in Roadbook Navigator's order: the junction mark (a short line down and to the right of the junction, ending in a dot), the other roads, each ending in a bar across, and on top of them the track, the way in and the way out, which ends in an arrow head. The canvas (200 × 135 canvas units, see core's `TULIP_CANVAS`) is scaled to `width` pixels, and its height keeps the proportions.

Each road is drawn in the style of its type, as Navigator does: square ends and sharp corners; a track 6 units wide; a small track 4; a low visibility track 4, dashed long and short; off track 4, in short dashes; a tarmac road as its two edges, 6 units apart; and a dual carriageway as its two edges, 8 units apart, with a centre line in the secondary colour. A road with handles is a smooth curve through them, as Navigator's `smoothSegments` draws it, and its end mark follows the curve.

### Editing

The component is controlled: the app keeps the selection and the tulip, and the component reports what the user does.

- **Selecting.** With `onSelectRoad`, tapping the way out or another road selects it, and tapping elsewhere on the canvas clears the selection; the way in cannot be selected, for now. The selected road (`selectedRoad`) has a halo under it. A road's area that catches the pointer is wider than the line, so a thin road is easy to tap.
- **Moving.** With `onChange`, the selected road has grab points: on each end it can move (the way out always starts at the junction, so only its end) and on each of its handles, with the colours swapped. While the user drags one, the road follows it; when they drop it, `onChange` gets the edited tulip, in whole canvas units. Grab points keep their size on screen and stay inside the canvas.
- **Handles.** Double-tapping the selected road adds a handle there, in the stretch nearest to it. Tapping a handle selects it (`selectedHandle`, `onSelectHandle`), with a ring around it; double-tapping it removes it. Adding or removing a handle clears the selected handle, because the indices of the others change.

The editor draws each waypoint's tulip in its roadbook row with `TulipView` (`WaypointTulip`, see the editor README's Roadbook section), with the palette's text colour as `ink` and its primary as `track`, as Navigator's app theme style. Only the selected row's tulip gets the editing props.

### Inside the package

Each component and calculation has a file of its own (AGENTS.md §7, one job per component):

- **Components:** `RoadShape` and `RoadHalo` (`road-shape.tsx`), `JunctionMark`, `GrabPoint` and `RoadGrabPoints`, the grab points of the selected road.
- **Hook:** `useDragPreview` (`use-drag-preview.ts`), which shows a drag without saving it, and gives `onChange` the edited tulip on drop.
- **Pure functions:** `roadPoints` (a road as the flat list of points Konva draws, from the canvas's top-left corner, as Navigator's `canvasPoints`), `smoothLine` (the smooth line through them, as many short straight stretches, so it can be dashed and outlined like a straight one), `roadOutline` (the closed outline of a road with two edges), `arrowHead` and `endBar` (the end marks), the shared `road-styles.ts`, and the edits of `tulip-edits.ts` that take canvas points from the pointer (`withRoadPointMoved`, `withHandleAt`). The edits that need no canvas, such as `addRoad` or `removeHandle`, are in core.

## Testing

Tests run in jsdom (`vitest.config.ts`). jsdom has no canvas of its own, so `@napi-rs/canvas` (a dev dependency) gives it a real one: Konva runs as in the browser, and the tests look at the shapes it holds (`Konva.stages`, `stage.find('Line')`) instead of at pixels.
