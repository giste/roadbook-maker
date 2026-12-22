# Roadbook Maker

A web app to create and edit rally **roadbooks**, entirely in the browser:

- Draw a route that follows roads, with manual segments for tracks.
- Add waypoints, notes and other items along the route.
- Draw the tulips.
- Save and open roadbooks as JSON files that [Roadbook Navigator](https://github.com/giste/roadbook-navigator), an Android rally navigation app, can import.

No account, no backend: your roadbooks are files on your computer. Services that need an API key (such as routing) use your own key, stored only in your browser.

## Status

Early development. You can draw a route that follows roads, adjust its line by hand, mark waypoints on it or accept those proposed at its turns, and see the roadbook beside the map, laid out as Roadbook Navigator's: a header with the route's start, end and length, and a row per waypoint with its distances and its tulip, drawn from its turn. Waypoints within a distance you choose in the settings from the previous one are highlighted. You can show a waypoint on the map turned the way the route arrives at it, and edit the selected waypoint's tulip in its row: move its way out, add other roads of each type, and bend them through points of their own. Save the roadbook as a JSON file, tulips included, to open it again later. Notes, texts and icons come next.

## Roadmap

First goal (MVP), delivered as small steps:

- [x] **0.** Development environment: Node.js LTS and pnpm installed, Git repository initialized, `.gitignore`.
- [x] **1.** Monorepo with pnpm, Vite + React + TypeScript, ESLint, Prettier, Vitest, and `pnpm check`.
- [x] **2.** MapLibre map with OpenFreeMap, centred on Spain.
- [x] **3.** Settings to enter the OpenRouteService key.
- [x] **4.** Click to add control points, draggable markers, and a route that follows roads drawn on the map.
- [x] **5.** Mark points of the route as waypoints, kept when the route is calculated again.
- [x] **5b.** Proposed waypoints at the route's turns, to accept or dismiss.
- [x] **5c.** Add a waypoint anywhere on the route, by double-clicking the line (since step 11, the double-click inserts a point, which a second double-click makes a waypoint).
- [x] **6.** Waypoint list with distances: from the previous waypoint, and total (since step 13, the roadbook in the side panel).
- [x] **7.** Save the roadbook as a JSON file (format version 1, checked by its JSON Schema) and open it again, by download and upload.

After the MVP:

- [x] **8.** Theme setting: light, dark or follow the system, chosen in the settings and remembered.
- [x] **9.** Map theme: a dark base map (OpenFreeMap Fiord) and route colours to match, chosen in the settings: light, dark or the same as the app.
- [x] **10.** Turn at each waypoint: the angle of the way out relative to the way in, shown in the waypoint list. The tulips will be drawn from it, with the way in always from the bottom.
- [x] **11.** Edit the points of a calculated route, for example to add a roundabout the road data lacks: double-click the line to insert a point, drag a point to move it, delete it from the side panel. Moving a control point next to an edited segment asks before calculating it again, because that discards the edits.
- [x] **12.** Show a waypoint on the map from the list: a click centres the map on it and turns it so the way in comes from the bottom, keeping the zoom; a double-click also zooms in, to see how to draw its tulip.
- [ ] **13.** Tulip editor: each waypoint shows its tulip in the side panel, drawn from its turn with the way in from the bottom, until the user edits it; the edited tulip is saved in the roadbook. Done so far: the roadbook in the side panel, as Roadbook Navigator's, with its header, distances and default tulips, and the short distance setting; editing the selected waypoint's tulip (its way out, other roads with Navigator's road types, and curves through bend points), saved in the file. Next: notes, with texts and then icons.

Later: satellite base maps, PDF and GPX export, offline use (PWA).

## Development

Requirements: Node.js 24 or newer and pnpm (the exact version is pinned in `package.json`).

```sh
pnpm install   # install dependencies
pnpm dev       # start the editor at http://localhost:5173
pnpm test      # run the tests
pnpm check     # run every check: types, lint, formatting, tests and build
```

The code is a pnpm monorepo:

| Package                                                | Contents                                                                     |
| ------------------------------------------------------ | ---------------------------------------------------------------------------- |
| [`packages/roadbook-core`](packages/roadbook-core)     | Domain model, JSON format and calculations, in pure TypeScript               |
| [`packages/roadbook-format`](packages/roadbook-format) | The roadbook JSON format and its JSON Schema, shared with Roadbook Navigator |
| [`packages/editor`](packages/editor)                   | The web app (React + Vite)                                                   |
| [`packages/tulip-editor`](packages/tulip-editor)       | React components that draw and edit a tulip, on a Konva canvas               |
| [`packages/logger`](packages/logger)                   | `@giste/logger`: reusable logger with levels                                 |
| [`packages/theme`](packages/theme)                     | `@giste/theme`: reusable beer palette                                        |

## Contributing

Read [AGENTS.md](AGENTS.md) first: it describes the architecture, the conventions and the workflow, for people and AI coding agents alike.

## License

Copyright (C) 2026 Giste

This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. See [LICENSE](LICENSE).
