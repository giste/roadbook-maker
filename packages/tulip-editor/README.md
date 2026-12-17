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

None yet: the package is being built (roadmap step 13).
