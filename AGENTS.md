# AGENTS.md

Guidance for AI coding agents (and humans) working on this repository. Read this file completely before making any change. In this file, _the user_ means the person directing the agent. If an instruction here conflicts with a request, stop and ask the user.

---

## 1. Project overview

A web app to create and edit **roadbooks**. With it you can:

- Draw a route that follows roads (routing), with manual segments for tracks that the router does not know.
- Add **roadbook items**: navigation waypoints, notes, dangers, fuel, and so on.
- Edit **tulips**, the roadbook diagrams.
- Save and open roadbooks as JSON files in **our own versioned format**. The existing Android navigation app, **Roadbook Navigator** (`../roadbook-navigator`), imports this format.

### 1.1 Principles

- **100 % in the browser.** No backend of our own and no database.
- **Users own their data.** Roadbooks are JSON files that the user opens and saves.
- **No developer API keys in the code.** Each user enters their own key for the services that need one (BYOK).
- **Providers can be swapped** (maps, routing, storage), because they sit behind interfaces.
- **Privacy.** No analytics, tracking or telemetry. Roadbooks, routes and API keys go only to the services the user chose: the routing provider when the user routes, and the map tile servers, which only see which map area is being viewed.
- The app is used mainly in Spain, but it must work anywhere in the world.

### 1.2 Licence

The project is free software under the **GNU General Public License v3.0 or later** (`GPL-3.0-or-later`), the same licence as Roadbook Navigator. See [LICENSE](LICENSE).

- **Third-party licences:** the app will list its dependencies and their licences in an About dialog (future), as Roadbook Navigator does on its About screen. Data attributions (maps, imagery) are always visible on the map (see [§4.1](#41-feature-rules)).

### 1.3 Glossary (ubiquitous language)

Use these terms consistently in code, the JSON format, the UI and the documentation. Do not invent synonyms. Where possible, they are the terms that Roadbook Navigator uses (in its `roadbook` module), so that the editor, the format and the Android app speak the same language. This is a first version: refine it when the JSON format is defined from the Android model.

| Term                  | Meaning                                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Roadbook**          | The whole document: route, items and metadata. The aggregate root of the domain (see [§4.2](#42-domain-modelling)).                                          |
| **Route**             | The path to follow: the control points, the segments between them and the resulting geometry.                                                                |
| **Control point**     | A point that shapes the route. It is not shown in the roadbook.                                                                                              |
| **Segment**           | The part of the route between two consecutive control points. Its mode is `routed` (by the routing provider) or `manual` (a straight line or drawn by hand). |
| **Geometry**          | The list of `[lon, lat, ele?]` coordinates that the route follows.                                                                                           |
| **Item**              | Something placed along the route that does not change it, with a type (`waypoint`, `note`, `danger`, `fuel`, …).                                             |
| **Waypoint**          | An item that is a numbered entry of the roadbook, with its tulip and notes. Same meaning as in Roadbook Navigator.                                           |
| **Proposed waypoint** | A waypoint the route suggests, such as at a turn, that the user has not accepted yet. The user accepts it (it becomes confirmed) or dismisses it.            |
| **Tulip**             | The diagram of a waypoint: the junction, the road in and out, the other roads and tracks, icons and texts.                                                   |
| **Notes**             | The column next to the tulip, with icons and texts.                                                                                                          |
| **Total**             | The distance along the route from the start to an item: what the odometer's total shows when the item is reached. Same meaning as in Roadbook Navigator.     |
| **Route length**      | The distance along the whole route, from the start to the end. Not called _total_, to avoid confusing the two.                                               |
| **Partial**           | The distance from the last waypoint that resets it (or from the start).                                                                                      |
| **CAP (heading)**     | The compass bearing of the road out of a waypoint.                                                                                                           |

---

## 2. Hard rules (never break these)

1. **Do not add, remove or upgrade dependencies without the user's explicit permission.** This covers every `package.json` and `pnpm-lock.yaml`. If a task needs a package, stop and ask. Say which package you need, why, its licence, its size or impact, and the alternatives you considered. Its licence must be compatible with GPL-3.0 (MIT, BSD, ISC and Apache-2.0 are). Once you have permission, add only what was approved, at its latest stable version. Do not bump existing versions unless asked.
2. **Never break the package dependency graph** described in [§4](#4-packages-and-dependency-rules).
3. **TypeScript is strict.** Do not use `any`, non-null assertions (`!`) or `@ts-ignore`/`@ts-expect-error` unless there is no alternative, and then add a comment that says why. Prefer `unknown` plus narrowing for untrusted data.
4. **Expected failures are values, not exceptions.** Network errors, invalid files and rejected API keys are returned as typed results (see [§6](#6-error-handling)).
5. **API keys never leave the browser storage.** They are never in the code, the roadbook JSON, exports, logs, URLs that get logged, or test fixtures.
6. **All user-facing text goes through i18n**, in English (default) and Spanish (see [§8](#8-strings-and-localization)).
7. **Everything is in English**: code, identifiers, comments, TSDoc, commit messages, file names and this documentation.
8. **Document everything.** Exported API gets full TSDoc (see [§9](#9-documentation)).
9. **Every change comes with tests**, covering every behaviour, branch and error path (see [§10](#10-testing)).
10. **Never change the roadbook JSON format without the user's approval.** It is a versioned contract with the Android app (see [§5](#5-roadbook-json-format)).
11. **Never commit without the user's explicit approval of that specific commit.** The same applies to anything that changes or publishes history (see [§12](#12-git-workflow)).

---

## 3. Tech stack

| Concern                 | Technology                                                                                                                                         |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Language                | TypeScript (strict)                                                                                                                                |
| Frontend                | React + Vite                                                                                                                                       |
| State                   | Zustand, with undo/redo history                                                                                                                    |
| Map                     | MapLibre GL JS                                                                                                                                     |
| Geographic calculations | Turf.js                                                                                                                                            |
| Tulip editor            | Konva (react-konva)                                                                                                                                |
| Format validation       | JSON Schema + Ajv                                                                                                                                  |
| Local persistence       | IndexedDB (idb or Dexie) for autosave. File System Access API to open and save files, with classic download/upload as a fallback (Firefox, Safari) |
| Tests                   | Vitest (plus React Testing Library for components)                                                                                                 |
| UI components           | Mantine, themed with our own palette (see [§7.1](#71-look-and-feel))                                                                               |
| Icons                   | Tabler Icons (`@tabler/icons-react`), the usual pairing with Mantine                                                                               |
| Lint and format         | ESLint, Prettier                                                                                                                                   |
| Package manager         | pnpm (monorepo with workspaces)                                                                                                                    |
| Runtime for tooling     | Node.js LTS, version pinned in the repository                                                                                                      |
| Deployment              | Static web (Cloudflare Pages or GitHub Pages)                                                                                                      |

Every package in this table is still subject to rule 1: ask before you install it. Before you add the first library for a concern, confirm the choice (for example idb or Dexie).

**Future (not now):** PWA for offline use, PDF export (print CSS or pdf-lib), GPX export.

**Supported browsers:** current versions of Chromium-based browsers (Chrome, Edge, Brave, Chromium…), Firefox and Safari.

- Use only standard web APIs. Feature-detect anything that not every supported browser has (for example the File System Access API, which only Chromium supports and Brave turns off by default) and provide a fallback.
- Test by hand in a Chromium-based browser. Firefox and Safari are tested on a best-effort basis (on Linux, GNOME Web uses WebKit, Safari's engine).

---

## 4. Packages and dependency rules

A pragmatic clean architecture in a pnpm monorepo. _Clean_: the code is split into layers, and every dependency points inwards, towards the domain. _Pragmatic_: the layers and the dependency rule are strict, but a layer is only used where it does real work (see [Pragmatic limits](#pragmatic-limits)).

```
packages/
  roadbook-format/   JSON Schema, example files (fixtures), icon catalogue, format changelog
  roadbook-core/     Pure TypeScript: no React, no MapLibre, no browser APIs
    src/domain/      Roadbook, Route, ControlPoint, Item, Tulip, total calculation
    src/format/      Serialize and parse, validation, version migrations
    src/export/      GPX (future)
  editor/            The web app (Vite + React)
    src/main.tsx        Composition root: creates the adapters and hands them to the app
    src/application/    Use cases with real logic: recompute route and totals, route segments, import with migration
    src/ports/          Interfaces for side effects: RoadbookStorage, ElevationService, IdGenerator
    src/infrastructure/ Adapters: IndexedDbStorage, FileStorage, the logger
    src/routing/        RoutingService port, provider descriptions and adapters (a future reusable package)
    src/state/          Zustand stores: the state of the app and the actions that change it
    src/ui/             React components and hooks, presenters, MapLibre map
    src/i18n/           Translations
  tulip-editor/      React components that draw and edit a tulip (Konva), controlled by the editor
  logger/            @giste/logger: reusable logger (see §4.3)
  theme/             @giste/theme: reusable beer palette (see §4.3 and §7.1)
```

### Layers

From the inside out. Each layer may use the layers inside it, never the ones outside it.

| Layer          | Where                                                  | What it holds                                                                                                                                           |
| -------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Domain         | `roadbook-core/src/domain`                             | The roadbook and its rules, as pure functions on immutable data (see [§4.2](#42-domain-modelling)). It knows nothing about the app.                     |
| Application    | `editor/src/application`, `src/ports`                  | Use cases: what the user can do that needs real logic. Ports: the interfaces the use cases need for side effects (storage, routing, ids, time).         |
| State          | `editor/src/state`                                     | Zustand stores. Their actions are the only way to change the app's state, and they call domain functions or use cases to do it.                         |
| UI             | `editor/src/ui`                                        | React components and hooks, presenters, the map, and the tulip editor from `tulip-editor`. They show the state and turn user events into store actions. |
| Infrastructure | `editor/src/infrastructure`, adapters in `src/routing` | Adapters that implement the ports with real services: browser storage, files, `fetch`, `crypto.randomUUID()`, the console.                              |
| Composition    | `editor/src/main.tsx`                                  | Creates the adapters and gives them to the app (through React contexts or store setup). The only place that imports the concrete adapters.              |

**The JSON format is not a layer.** `roadbook-format` is the external contract with the Android app (schema, fixtures, icon catalogue): data at the outer edge, like a database schema or an external API. `roadbook-core/src/format` is its adapter: it maps between the domain and the JSON (parse, validate, migrate, serialize). The domain never knows about the JSON.

What goes where:

- **Every change to the roadbook goes through a store action**, which calls a domain function or a use case. Components never build a new roadbook themselves, and never decide a domain rule (for example, that the ends of the route are always waypoints).
- **A use case** holds logic that is more than one domain call: coordinating several ports or domain functions, or taking a decision that the UI must react to. It is a plain function, `(state, input, dependencies) → result`, tested with fake ports.
- **Side effects stay behind ports**: storage, network, ids, the clock. The domain and the use cases get them as arguments, so they stay pure and easy to test.
- **Presenters** are pure functions in `ui` that turn the state into what a component draws (for example, the route into map markers and lines). Components keep only the rendering and the event handling.
- **UI state stays in `ui`**: the selection, open dialogs, hover. It does not go into the roadbook store. When it grows, it moves into a hook or a UI store.
- **Questions about the domain belong to the domain**: a function like "is this control point an end of the route?" goes in `roadbook-core`, not in a component.

### Pragmatic limits

- **Do not add a use case for a trivial action.** If an action only calls one domain function, the store calls it directly. A use case holds real logic: calculations, coordination of several ports, or decisions.
- **Do not add a port without a side effect or a real need to swap the implementation.** Pure libraries (Turf, Ajv) are used directly.
- **Do not abstract MapLibre or Konva.** They are UI: MapLibre lives in the editor's `ui`, and Konva in `tulip-editor`.
- **No layer for its own sake.** Create a folder (`application`, `ports`, `state`) the first time something belongs in it.

### Dependency rules

```
editor ───────▶ roadbook-core ──▶ roadbook-format
   │                  ▲
   ├──▶ tulip-editor ─┘
   │
   └──▶ logger*, theme*            * reusable package (see §4.3)
```

- `roadbook-format` depends on nothing. `roadbook-core` depends only on `roadbook-format`. `tulip-editor` depends only on `roadbook-core` (and on React and Konva, as peer dependencies). `editor` may depend on all the others.
- **Reusable packages depend only on other reusable packages**, never on an app package. `roadbook-core` does not use them: it does not log, and it has no UI.
- **`roadbook-core` never depends on React, MapLibre or browser APIs** (`window`, `document`, `fetch`, IndexedDB, …). Enforce this with its `tsconfig` (no `DOM` lib) and ESLint import rules, not only by review.
- **Inside `editor`, dependencies point inwards**, following the layers above: `ui` → `state` → `application` and `ports` → `roadbook-core`. `infrastructure` implements `ports`. `application` never imports from `ui`, `state` or `infrastructure`, and `state` never imports from `ui`.
- **Only the composition root (`main.tsx`) imports concrete adapters.** The rest of the app uses the ports, and may import their types (errors, ids) from the port, never from the adapter.
- **Enforce these rules with ESLint import restrictions** between the editor's folders, as for `roadbook-core`, not only by review.
- **Each package exposes its public API only through `src/index.ts`.** Other packages never import internal files (no deep imports like `roadbook-core/src/domain/...`).
- **The domain model and the JSON format are separate.** The JSON is a versioned contract with the Android app. `roadbook-core/src/format` maps between the two.
- **Only `roadbook-core/src/format` imports `roadbook-format`**, never `src/domain`. Enforce this with an ESLint import restriction once `roadbook-format` exists.
- Do not add new packages without the user's approval.
- **Package-specific details** (responsibility, public API, how each feature works, design decisions and testing notes) live in each package's `README.md`, not in this file. Read it before working in a package, and update it in the same change.

### 4.1 Feature rules

Rules that apply across the app. How each feature works is described in the README of the package that implements it: [`packages/editor/README.md`](packages/editor/README.md) (maps, routing, API keys) and [`packages/roadbook-core/README.md`](packages/roadbook-core/README.md) (roadbook points and totals).

- **Always show the attribution that each map or data provider requires.**
- **The routed geometry is stored in the roadbook.** Opening a roadbook never re-routes it.
- **The app works without an API key:** map, manual segments, tulip editing, open and save. It asks for a key only when the user tries to route. Keys are never stored outside the browser (rule 5).

### 4.2 Domain modelling

- **`Roadbook` is the aggregate root.** It owns the route, its control points and segments, and the items. Every change goes through functions on the roadbook (for example `addControlPoint(roadbook, …)`), which return a new roadbook and keep the derived data (geometry, distances, totals) consistent.
- **Immutable data.** Domain types are `readonly`, and changes create new objects instead of mutating them. This also makes undo/redo simple: each history entry is just a previous roadbook.
- **Invariants are checked on creation.** Functions that build domain objects from untrusted data (a file, a routing response) return a `Result` (see [§6](#6-error-handling)). Inside the domain, objects are always valid.
- **Typed IDs and values.** IDs are _branded types_ (a TypeScript technique that makes, for example, `ItemId` and `ControlPointId` incompatible although both are strings), so they cannot be mixed up. Units are documented in TSDoc: metres for distances, degrees for angles and bearings.
- **Derived data is computed, never edited.** Distances, totals and partials are computed by `roadbook-core` functions from the route and the items.
- Use the terms of the [glossary](#13-glossary-ubiquitous-language).

### 4.3 Reusable packages

Some packages are meant to be reused by other apps, not only by Roadbook Maker, as Roadbook Navigator's reusable modules are. For now: `@giste/logger` and `@giste/theme`. Besides every other rule in this file, a reusable package:

- Is named `@giste/<name>`, in the folder `packages/<name>`. App packages are named `@roadbook-maker/<name>`.
- Contains **nothing specific to Roadbook Maker**: no app names, rally terms or app-specific defaults. The app passes in what is specific to it, for example the logger's prefix.
- Depends **only on other reusable packages**, never on an app package. A library that the app must also use (such as React for a package of components) is a _peer dependency_: the app installs it, and the package uses the app's copy.
- Has its own README, tests and public API (`src/index.ts`), like any other package, and keeps that API small and stable.
- Stays in this monorepo while Roadbook Maker is its only user. When a second app needs it, it moves to its own repository and is published to a registry (npm or GitHub Packages), with semantic versioning and a changelog. Ask the user before doing so, and decide its licence then: GPL forces every app that uses it to be GPL, so libraries are often MIT or LGPL.
- Do not copy reusable code between apps, and do not use Git submodules for it.

---

## 5. Roadbook JSON format

- It is **our own format**. It does not have to look like Rally Navigator's `.rn2`. The Android app will have an importer for it that converts it to its internal model, as it already does with `.rn2`.
- Design it to map cleanly onto the Android app's internal model (see `../roadbook-navigator`, module `roadbook`).
- The `version` field is mandatory from the start. The JSON Schema is versioned, and there are migrations between versions.
- Every point and item has a stable ID (UUID).
- **Data is precomputed in the editor:** route geometry, route length, distance per segment and the total of every item. The Android app only reads it.
- Geometry is an array of `[lon, lat, ele?]` coordinates (GeoJSON style), not an encoded polyline, so that it is simple to parse in Kotlin.
- **Tulips are structured data** (entry and exit angles, other tracks and their type, icons with a position), not SVG or PNG, so that Android draws them with its existing renderer. A preview image is optional and never the main source.
- The schema details will be defined later, from the Android app's model.
- **Any format change** needs the user's approval and comes with: a schema update, a version bump if the change is incompatible, a migration, updated or new fixtures, and an entry in the format changelog.
- Imported files are untrusted. Validate them with Ajv before you use them, and never trust a field the schema has not checked.

---

## 6. Error handling

- **Expected failures are returned, not thrown.** Use a discriminated union, for example:

  ```ts
  type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
  type RoutingError =
    | { kind: 'network' }
    | { kind: 'invalidKey' }
    | { kind: 'quotaExceeded' }
    | { kind: 'noRouteFound' };
  ```

- Adapters in `infrastructure` catch exceptions at the boundary (fetch, IndexedDB, file access, JSON parsing) and map them to these typed errors.
- Errors carry a typed reason (`kind`), not a user-facing message. The UI maps each reason to an i18n text.
- `throw` is only for programming errors (broken invariants), never for expected runtime failures.
- Handle `AbortController` cancellation (for example a superseded routing request) as a normal outcome, not as an error to show.
- Never let an unhandled promise rejection reach the user. Every `async` call is awaited or explicitly handled.

---

## 7. UI and state

- **Use Mantine components** (buttons, forms, menus, modals, notifications, layout) before writing your own. Write a custom component only when Mantine has nothing suitable.
- **Function components and hooks only.** Keep components small. Move logic that is not about rendering into pure functions, the store or use cases, where it is easy to test.
- **One job per component.** Split a component when it starts doing more than one of: drawing several kinds of things, handling a kind of user interaction, holding state, or computing data. Signs that it is time:
  - an inner function that returns JSX (such as `renderRow` or `roadLine`): make it a component;
  - state with the logic around it (a drag, a selection): move it into a custom hook (`useXxx`);
  - a calculation or decision that is not about rendering: move it into a pure function, with its own tests.
- **Zustand:** one store per concern (for example the roadbook document, the UI state, the settings). The roadbook document store owns the undo/redo history. Components select only the slices they need.
- **MapLibre and Konva** are used directly inside `ui` components. Keep the calculations they need (projection, totals, angles) in `roadbook-core`, as pure tested functions.
- **Accessibility:** this is a desktop editor, so use semantic HTML, form labels, keyboard access for the main actions, and enough contrast.
- **Security:**
  - Content Security Policy. No unnecessary third-party scripts.
  - Never use `dangerouslySetInnerHTML`. React escapes text by default, so keep it that way for any text that comes from imported files.

### 7.1 Look and feel

The app has a clean, modern look, and shares its visual identity with Roadbook Navigator.

- **Palette:** the Giste beer palette (bock, tripel, straw, sage, kriek, on foam or stout), ported from Roadbook Navigator's `:core` (`core/src/main/java/dev/giste/core/ui/theme/ui/BeerColorScheme.kt`). Its comments explain why each color was chosen.
  - The colors are defined once, in the reusable package `@giste/theme` (see [§4.3](#43-reusable-packages)), as neutral tokens (plain color values, independent of any framework). Say where the colors come from in a comment there.
  - The Mantine adapter, which builds the Mantine theme from the tokens, lives in the editor for now. Move it to its own reusable package (for example `@giste/theme-mantine`) when another app needs it.
  - Roadbook Navigator keeps its own copy in Kotlin. When a color changes in one app, change it in the other too. (Generating both from one shared token file may come later.)
- **Light and dark themes**, following the system setting by default. Every color works in both.
- **Spacing:** Mantine's default spacing sizes (`xs` to `xl`). Its components are tuned for them.
- **Desktop density.** Do not copy Roadbook Navigator's rider sizes (56 dp touch targets, 1.25× text). The editor is used with a mouse and a keyboard.
- **Never hardcode colors, spacing or font sizes** in components. Use the theme (Mantine props and its CSS variables). The same applies to map layers drawn with MapLibre (route line, markers) and to the tulip editor: take their colors from the theme.
- **Contrast:** a test checks that every text color reaches WCAG AA contrast (4.5:1) on its background, in both themes, as Roadbook Navigator's `BeerColorSchemeTest` does.

### 7.2 Settings and local storage

- **Settings** (base map, routing provider, language, theme…) live in a settings store. Every setting has a documented default, and the app works with the defaults before anything has been stored. The UI reacts to every change at once.
- **Where things are stored:**
  - Settings: `localStorage`.
  - API keys: only in the browser (rule 5). See [`packages/editor/README.md`](packages/editor/README.md).
  - The roadbook being edited: autosaved to IndexedDB (debounced), so that closing the tab or a crash loses no work. On start, the app offers to restore it. Saving to a file is still the user's action.
- **Stored data is versioned.** The autosaved roadbook uses the JSON format, with its `version` and the same migrations. Settings carry their own version number.
- **Storage never crashes the app.** Unreadable, corrupt or unknown data falls back to the defaults, and the user is told when something could not be restored. Storage failures (for example quota exceeded) are typed results.
- **Every storage name has the `roadbook-maker.` prefix** (localStorage keys, the IndexedDB database), so that it never clashes with other apps on the same origin.
- Only the storage adapters (`infrastructure`) touch browser storage. The rest of the app uses ports such as `RoadbookStorage`.

### 7.3 Logging

- **Log only through the `Logger` interface** of the reusable package `@giste/logger` (see [§4.3](#43-reusable-packages)), never with bare `console.log` in committed code. Code receives a `Logger` (for example as a parameter or through a React context), so tests can pass a `FakeLogger`.
- **Logs go only to the browser's developer console.** No remote logging, error-reporting or analytics services ([§1.1](#11-principles), privacy). A user who reports a bug can copy the console output.
- **Levels:** `debug`, `info`, `warn` and `error`.
  - In development (`pnpm dev`), every level is shown.
  - In the production build, only `warn` and `error`, unless the user turns on debug logging with the `roadbook-maker.debug` localStorage entry, to help diagnose a problem.
- **What to log:**
  - Failures at the boundaries, with their typed reason: a routing request that failed (`kind`), a storage error, a file that could not be imported.
  - Important events: a roadbook loaded, a migration applied, a route recomputed. Timings and details go at `debug` level.
- **What never to log:** API keys, the contents of roadbook files, or precise coordinates outside `debug` level.
- **A log is not an error message for the user.** Logging a failure never replaces showing it in the UI, through its typed error and i18n text ([§6](#6-error-handling)).
- `roadbook-core` does not log: it returns `Result`s, and the caller decides whether and how to log them.
- The logger package is created the first time something needs to log. It is a thin layer over `console` with levels and a prefix, with no library. Its tests check the level filtering.

---

## 8. Strings and localization

- Every user-facing text is an i18n key, with translations in **English (default) and Spanish**. Every key exists in both languages, and a test checks this.
- This includes error messages, units, labels and tooltips. Use placeholders and plural rules, never string concatenation.
- Format numbers, distances and dates with the current locale. The model stores metres, and the UI formats them.
- **Legally fixed text** (map attributions such as "© OpenStreetMap") is not translated. Keep it in the map configuration, with a comment that says why.
- **Product names** (such as Roadbook Maker, Roadbook Navigator, OpenRouteService) are not translated. The app's own name is a constant in code; messages that mention it take it as a placeholder (`{appName}`).
- **Accepted exceptions** (no i18n needed): log messages, error messages meant for developers, storage keys, identifiers, test names and test data.
- Ask the user before you choose the i18n library (rule 1).

---

## 9. Documentation

- **Exported API:** TSDoc on every exported function, type, interface, class and property. Explain behaviour, units, parameters, the return value and the error cases.
- **Internal code:** comments that explain _why_, not _what_. Document non-trivial algorithms in detail (geometry, totals, segment routing).
- Each package has a `README.md` (see [§4](#4-packages-and-dependency-rules)). Update it in the same change whenever its API or design decisions change.
- No commented-out code. A `TODO` must say what is missing and why.
- **Licence header:** every source file (`.ts`, `.tsx`, `.css`, config scripts) starts with:

  ```ts
  // SPDX-License-Identifier: GPL-3.0-or-later
  // Copyright (C) 2026 Giste
  ```

  Generated files and JSON files have no header.

---

## 10. Testing

**Everything is tested:** every behaviour, branch, error path and UI state. Do not test framework internals (React rendering, Zustand storing a value, a library's own behaviour).

### 10.1 Test types

| Type       | Where                               | What                                                                                                                                                                                           |
| ---------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit       | next to the code, `*.test.ts`       | `roadbook-core` domain and format (parsing, validation, migrations, totals, geometry), use cases with fake ports, stores and their actions (including undo/redo), adapters with a fake `fetch` |
| Fixture    | `roadbook-format/fixtures`          | Valid, invalid and edge-case roadbook files, used by core and editor tests (and by the Android app)                                                                                            |
| Component  | next to the component, `*.test.tsx` | Components in every state, user interactions and callbacks, using React Testing Library                                                                                                        |
| End-to-end | (future)                            | Main user flows in a real browser, for example with Playwright, after approval                                                                                                                 |

### 10.2 Conventions

- **Prefer fakes to mocks.** Fakes of ports are named `FakeXxx` (for example `FakeRoutingService`) and live next to the tests that use them, or in a shared `test/` folder when several test files use them.
- Name tests as behaviour: `describe('computeItemTotal')` with `it('returns 0 for an item at the route start')`.
- Each test follows Arrange / Act / Assert and checks one behaviour.
- **Tests are deterministic.** No real network, time or randomness. Inject clocks and UUID generators, and use Vitest fake timers for debounces.
- In component tests, find elements the way the user does: by role, label or visible text. Use `data-testid` only when there is no meaningful role or text.
- Code that is hard to test in jsdom (MapLibre, Konva) stays thin. Its logic lives in tested pure functions.
- Bug fixes start with a failing test that reproduces the bug.
- `roadbook-core` aims for full coverage. Coverage is measured with Vitest.

---

## 11. TypeScript and naming conventions

- Formatting is Prettier's. Linting is ESLint's, with the TypeScript rules. Do not argue with the formatter.
- ES modules only. Prefer `const`, `readonly` and immutable updates. Use named exports, not default exports.
- Prefer `type` for unions and data shapes, and `interface` for ports.
- Coordinates are always `[lon, lat]` (GeoJSON/MapLibre order). Distances are metres in the model and are formatted only in the UI.
- Log only through `@giste/logger`, never with bare `console.log` in committed code (see [§7.3](#73-logging)).

| Element                       | Convention                                                        | Example                                     |
| ----------------------------- | ----------------------------------------------------------------- | ------------------------------------------- |
| Files                         | kebab-case                                                        | `compute-item-total.ts`, `route-layer.tsx`  |
| Types, interfaces, components | PascalCase                                                        | `Roadbook`, `RoutingService`, `MapView`     |
| Functions, variables          | camelCase                                                         | `computeItemTotal`, `controlPoints`         |
| Constants                     | `UPPER_SNAKE_CASE`                                                | `DEFAULT_MAP_STYLE`                         |
| Ports and adapters            | port name plus a descriptive prefix for the adapter, never `Impl` | `RoutingService`, `OpenRouteServiceAdapter` |
| Use cases                     | verb plus noun function                                           | `recomputeRoute`, `importRoadbook`          |
| Zustand hooks                 | `useXxxStore`                                                     | `useRoadbookStore`                          |
| Test doubles                  | `FakeXxx`                                                         | `FakeRoutingService`                        |
| i18n keys                     | dotted, by screen or feature                                      | `settings.apiKey.invalid`                   |

---

## 12. Git workflow

### 12.1 Every commit needs the user's approval

- **The user must allow every commit.** An agent never runs `git commit` on its own initiative. Before each commit, show the user the list of staged files, a short summary of the changes and the proposed commit message, and wait for an explicit "yes". Approval covers **only that commit**.
- The same approval is required, every time, for any operation that changes or publishes history: `push`, `merge`, `rebase`, `commit --amend`, `cherry-pick`, `revert`, `reset` of committed work, `tag`, branch deletion, and opening or merging a pull request.
- If the user declines, leave the changes uncommitted and ask how to proceed.

### 12.2 Branches

- `main` is always buildable, tested and deployable. **Never commit directly to `main`.**
- One short-lived branch per task, created from an up-to-date `main`, named `<type>/<short-kebab-case-description>`, for example `feat/map-openfreemap`.
- Rebase your own unpublished branch on `main` rather than merging `main` into it. Delete the branch after it is merged.

### 12.3 Commits

- [Conventional Commits](https://www.conventionalcommits.org/): `<type>(<scope>): <summary>`.
  - **Types:** `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `build`, `ci`, `chore`, `style`.
  - **Scope:** the package (`format`, `core`, `editor`, `logger`, `theme`). Omit it for changes that span the whole repository.
  - **Summary:** imperative mood, lowercase, no trailing period, at most 72 characters in the subject line.
  - **Body** (optional, wrapped at 72 characters): _what_ and _why_, not _how_.
  - **Footer:** `BREAKING CHANGE: <description>` for incompatible changes to the JSON format or a package's public API, plus references such as `Refs: #12`.
- **Atomic commits:** one logical change per commit, with code and its tests in the same commit. Moves and renames go in their own commit.
- **Every commit builds and passes the checks** in [§13](#13-agent-workflow).
- **Stage deliberately:** add files by path and review `git diff --staged`. Avoid `git add -A` and `git add .`.
- **Never commit** `node_modules`, build output (`dist`), coverage reports, IDE files, `.env` files, API keys or other secrets. Keep `.gitignore` up to date.
- **Never bypass hooks** (`--no-verify`).

### 12.4 Pull requests and merging

- Every change reaches `main` through a small, focused pull request. Its description states what changed, why and how it was tested.
- Merge only when `pnpm check` passes locally on the branch (there is no CI yet). Prefer **squash merge**, with a proper Conventional Commits message: a title, a behaviour-level body and footers. Do not use the auto-generated list of branch commits.

### 12.5 History safety

- Never rewrite published history, and never force-push to `main`. On your own branch, rewrite history only with the user's approval, using `--force-with-lease`.
- Never run commands that discard work (`git reset --hard`, `git clean -fd`, `git checkout -- <path>`, `git stash drop`) without explicit approval.

### 12.6 Releases

- Releases are tagged on `main` with annotated [SemVer](https://semver.org/) tags (`vMAJOR.MINOR.PATCH`), only by the maintainers.
- The roadbook format has its own version, independent of the app's version.

---

## 13. Agent workflow

1. **Understand first.** Read this file, the package `README.md` and the existing code and tests before you change anything.
2. **Keep changes small and scoped.** One small, coherent change at a time that a reviewer can read in a few minutes. Do not refactor unrelated code.
3. **Before you add to an existing component, check whether the addition gives it a new job** (see [§7](#7-ui-and-state)). If it does, extract first, in its own step, and then add the feature.
4. **Ask before you:** add or upgrade a dependency, change the package graph, change a package's public API, change the JSON format, delete user-facing functionality, or touch Git history.
5. **Before finishing**, run `pnpm check` and make sure it passes. It runs all the checks, which can also be run one by one (the scripts are created in MVP step 1):
   - `pnpm typecheck`
   - `pnpm lint`
   - `pnpm format:check`
   - `pnpm test`
   - `pnpm build`

   There is no CI yet: these checks run locally. A GitHub Actions workflow that runs `pnpm check` may be added later.

6. **Definition of done:**
   - [ ] Package boundaries respected: `roadbook-core` is free of browser and UI code, and there are no deep imports.
   - [ ] Strict TypeScript, with no unexplained `any`, `!` or `@ts-ignore`.
   - [ ] Expected failures are typed results, and the UI maps them to texts.
   - [ ] New texts exist in English and Spanish.
   - [ ] Exported API has TSDoc, and the package `README.md` is up to date.
   - [ ] Tests cover every behaviour, branch and error path.
   - [ ] No API keys or secrets in code, fixtures, logs or exports.
   - [ ] New source files start with the licence header.
   - [ ] Dependencies are unchanged, or contain only the approved changes.
   - [ ] The work is on a task branch, and each commit was approved by the user.

---

## 14. References

- GraphHopper Maps (`graphhopper/graphhopper-maps`, TypeScript/React) as an interaction reference: dragging points, inserting points on the line, elevation profile. Respect its licence if any code is reused.
- `../roadbook-navigator/AGENTS.md`: the Android app's conventions. This file follows the same philosophy.
- Roadbook Navigator's theme (`../roadbook-navigator/core/src/main/java/dev/giste/core/ui/theme/`): the source of the palette (see [§7.1](#71-look-and-feel)).
- [Mantine documentation](https://mantine.dev/).
