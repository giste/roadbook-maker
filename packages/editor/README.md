# @roadbook-maker/editor

The Roadbook Maker web app: React, built and served with Vite.

## Responsibility

The user interface and everything that needs the browser: the map, the tulip editor, settings, local storage, files and calls to external services. Domain logic and calculations live in `@roadbook-maker/core`.

## Structure

So far: `src/main.tsx` (entry point), `src/app.tsx` (root component: title bar and map), `src/ui/map/` (base maps and the map component), `src/ui/logger-context.tsx` and `src/infrastructure/logging/` (logging). The layers in AGENTS.md §4 are created when first needed:

| Folder                | Contents                                                                 |
| --------------------- | ------------------------------------------------------------------------ |
| `src/application/`    | Use cases with real logic                                                |
| `src/ports/`          | Interfaces to the outside world (`RoutingService`, `RoadbookStorage`, …) |
| `src/infrastructure/` | Adapters that implement the ports                                        |
| `src/state/`          | Zustand stores                                                           |
| `src/ui/`             | React components, map, tulip editor                                      |
| `src/i18n/`           | Translations                                                             |

## Running

From the repository root:

```sh
pnpm dev                                         # development server at http://localhost:5173
pnpm build                                       # production build in packages/editor/dist/
pnpm --filter @roadbook-maker/editor preview     # serve the production build locally
```

## Map

### Base maps

The base maps the user can choose are a configuration list in `src/ui/map/base-maps.ts` (`BASE_MAPS`). Adding a base map means adding an entry there.

| Field      | Description                                                                                                                                                       |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`       | Stable identifier, stored in the settings. `getBaseMap(id)` falls back to `DEFAULT_BASE_MAP` when the id is unknown, so an outdated setting never breaks the app. |
| `name`     | Shown in the layer selector. It is a product name, so it is not translated.                                                                                       |
| `type`     | `'vector'` for now. Raster base maps (satellite imagery) will add a `'raster'` variant.                                                                           |
| `styleUrl` | URL of the MapLibre style.                                                                                                                                        |

Current base maps: OpenFreeMap Liberty (default), Bright and Positron. They need no API key.

**Attribution:** a vector style declares its attribution in its sources (OpenFreeMap: "OpenFreeMap © OpenMapTiles Data from OpenStreetMap"), and MapLibre shows it automatically, so the list stores none. Raster base maps will carry an explicit attribution, because their tile URLs do not provide one.

### Map component

`MapView` (`src/ui/map/map-view.tsx`) renders an element that fills its parent, creates a MapLibre map in it with the base map's style and an initial area, and removes the map when it unmounts. It shows MapLibre's attribution and its navigation control (zoom and compass). The editor opens on mainland Spain and the Balearic Islands (`INITIAL_BOUNDS` in `src/app.tsx`).

**MapLibre's worker:** MapLibre decodes vector tiles in a Web Worker, and by default looks for the worker file next to its own main file. Vite moves that file when it bundles MapLibre, so `src/ui/map/maplibre-worker.ts` (imported once in `src/main.tsx`) gives MapLibre the worker's real URL with `setWorkerUrl()`, using Vite's `?worker&url` import. Without it, only the raster relief appears and the console shows "Worker failed to load".

MapLibre is used directly, not wrapped (AGENTS.md §4): later features get the `MapLibreMap` instance and add their own sources and layers.

**Generic code:** `src/ui/map/` contains only generic map code (base maps, the map component, the layer selector), with no roadbook terms, so that it can become a reusable package (AGENTS.md §4.6) once its API is stable. Roadbook-specific layers and interactions go elsewhere (for example `src/ui/route/`).

## Logging

The editor logs through `@giste/logger` (AGENTS.md §7.3). ESLint forbids `console` in this package.

- **Policy** (`src/infrastructure/logging/app-logger.ts`): messages are prefixed `[roadbook-maker]`. Every level is written in development (`pnpm dev`); in the production build only warnings and errors, unless debug logging is on.
- **Debug logging in production:** run `localStorage.setItem('roadbook-maker.debug', 'true')` in the browser console and reload. Remove the entry to turn it off. If the browser blocks storage, debug logging stays off and the app still starts.
- **Getting the logger:** `src/main.tsx` wraps the app in a `LoggerProvider`; components call `useLogger()` (`src/ui/logger-context.tsx`). It throws if there is no provider, which is a programming error.
- **What is logged so far:** errors that MapLibre reports (`MapView`), such as a style or tiles that cannot be loaded. Showing them to the user comes with i18n.

## Design decisions

- **`src/main.tsx` throws if `#root` is missing.** It is a programming error (`index.html` always has it), so it is not modelled as a `Result`, and no non-null assertion (`!`) is needed.

## Testing

- Tests run in **jsdom**, a simulated browser, configured in `vite.config.ts`. `src/test-setup.ts` adds the jest-dom matchers (`toBeInTheDocument()`, …) and cleans the page after each test.
- Components are tested with **Testing Library**, finding elements the way a user does: by role, label or visible text (AGENTS.md §10.2).
- **Render components with `renderWithProviders()`** (`src/test/render.tsx`): it wraps them in the providers of `src/main.tsx`, with fakes, and returns the `FakeLogger` so tests can check what was logged.
- **MapLibre is faked in every test:** jsdom has no WebGL, so `src/test-setup.ts` replaces `maplibre-gl` with `src/test/fake-maplibre.ts`. Tests check what our code asks MapLibre to do (options, controls, event listeners, removal) through `FakeMapLibreMap.instances`, and can trigger MapLibre events with `fire()`. Check the real map by eye with `pnpm dev`.
- ESLint enforces the Rules of Hooks for every file in this package.

```sh
pnpm --filter @roadbook-maker/editor test          # run once
pnpm --filter @roadbook-maker/editor exec vitest   # watch mode
```
