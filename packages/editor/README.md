# @roadbook-maker/editor

The Roadbook Maker web app: React, built and served with Vite.

## Responsibility

The user interface and everything that needs the browser: the map, the tulip editor, settings, local storage, files and calls to external services. Domain logic and calculations live in `@roadbook-maker/core`.

## Structure

So far: `src/main.tsx` (entry point), `src/app.tsx` (root component: title bar, side panel and map), `src/ui/side-panel/` (the panel beside the map), `src/ui/selection.ts` (what is selected), `src/state/route-store.ts` (the route and the actions that change it, see [Route store](#route-store)), `src/state/settings-store.ts`, `src/ports/settings-storage.ts` and `src/infrastructure/storage/settings-storage.ts` (the user's settings, see [Settings](#settings)), `src/ports/id-generator.ts` (the port that makes new ids), `src/ui/map/` (base maps and the map component), `src/ui/route/` (routing the route's segments, showing their failures, and the presenter that turns the route into what the map draws), `src/routing/` (routing, see [Routing](#routing)), `src/infrastructure/storage/` and `src/ui/api-key-context.tsx` (API keys), `src/ui/settings/` (settings button, modal, sections and forms), `src/ports/roadbook-files.ts`, `src/infrastructure/files/` and `src/ui/roadbook-file/` (saving and opening files, see [Roadbook files](#roadbook-files)), `src/ui/logger-context.tsx` and `src/infrastructure/logging/` (logging), `src/ui/theme/` (Mantine theme), `src/i18n/` (translations). The layers in AGENTS.md §4 are created when first needed:

| Folder                | Contents                                                                |
| --------------------- | ----------------------------------------------------------------------- |
| `src/application/`    | Use cases with real logic                                               |
| `src/ports/`          | Interfaces to the outside world (`ApiKeyStorage`, `SettingsStorage`, …) |
| `src/infrastructure/` | Adapters that implement the ports                                       |
| `src/routing/`        | Routing port, provider descriptions and adapters (a future package)     |
| `src/state/`          | Zustand stores                                                          |
| `src/ui/`             | React components, map, tulip editor                                     |
| `src/i18n/`           | Translations                                                            |

## Route store

`createRouteStore({ newId })` (`src/state/route-store.ts`) makes a plain Zustand store, with no React, that holds the route the user is editing and `droppedCount`, the waypoints routing removed since the user last closed the alert about them. Every change to the route goes through its actions (AGENTS.md §4), which call the domain functions of `@roadbook-maker/core`:

- `addControlPoint(position)`, `moveControlPoint(id, position)`, `removeControlPoint(id)`: change the control points. Adding and removing call `ensureEndWaypoints`, so the first and last points always have a waypoint.
- `setWaypoint(at)`, `removeWaypoint(id)`, `toggleWaypoint(at)`, `markWaypointReviewed(id)`, `acceptWaypoint(id)`: change the waypoints. Marking as reviewed and accepting both make the waypoint `confirmed` (`confirmWaypoint`). Removing the waypoint of an end gives it a new automatic one, and `toggleWaypoint` leaves the ends as they are.
- `addWaypointOnLine(segment, position)`: makes the place of a routed segment's line nearest to `position` a confirmed waypoint with a new id (`setWaypointOnLine`): on the point there, or on a new calculated point. It returns that point (`PlacedRoutePoint`: segment, index, position), so the caller can select it, or `undefined` if nothing changed (a segment that needs routing, an end of the line, or a point that is already a waypoint).
- `openRoadbook(text)`: reads a roadbook file with core's `parseRoadbookJson`; its route replaces the one being edited (with automatic waypoints on its ends if it has none), and `droppedCount` goes back to zero. It returns the route, or the file's `RoadbookFileError`, in which case nothing changes.
- `applyRouting(ends, path)`: gives a segment its routed line (`setSegmentGeometry`), with a `proposed` waypoint (new id) at each of the path's `suggestedWaypoints`, and adds the waypoints it dropped to `droppedCount`, counted on the current route. `clearDroppedCount()` sets it back to zero.

New ids come from `newId`, an `IdGenerator` port (`src/ports/id-generator.ts`): the app gives `crypto.randomUUID`, and the tests give a counter, so they can predict the ids. The tests use the store directly, with `getState()`.

`src/main.tsx` creates the store, with `crypto.randomUUID`, and `RouteStoreProvider` (`src/state/route-store-context.tsx`) gives it to the components, which read it with `useRouteStore(selector)`: a component renders again only when the part it selects changes. `renderWithProviders` gives each test a new store, and returns it.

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

Current base maps: OpenFreeMap Liberty (default), drawn with OpenFreeMap Fiord when the map is dark. They need no API key.

**Attribution:** a vector style declares its attribution in its sources (OpenFreeMap: "OpenFreeMap © OpenMapTiles Data from OpenStreetMap"), and MapLibre shows it automatically, so the list stores none. Raster base maps will carry an explicit attribution, because their tile URLs do not provide one.

### Map component

`MapView` (`src/ui/map/map-view.tsx`) renders an element that fills its parent, creates a MapLibre map in it with the base map's style and an initial area, and removes the map when it unmounts. It shows MapLibre's attribution and its navigation control (zoom and compass). The editor opens on mainland Spain and the Balearic Islands (`INITIAL_BOUNDS` in `src/app.tsx`).

**Moving to an area:** `focusBounds` is an area to show, like the initial one. Once the map has loaded, and each time a new value is given (a new object, even with the same corners), the map moves to it with `fitBounds`, with the same padding and never zooming in past `FOCUS_MAX_ZOOM` (15), so a single point is shown with the roads around it. The map is not created again, and the same object given again does not move it, so the map stays where the user moved it.

**Clicks:** `onMapClick(position)` receives the clicked position as a `GeoPoint`, with the longitude wrapped into [-180, 180] (past the antimeridian the map repeats the world). It is called `MAP_CLICK_DELAY_MS` (300 ms) after the click: a double-click starts with two clicks, and if its `dblclick` comes within that time both are dropped, so a double-click on the map only zooms and adds no control point. Clicks on markers and points are reported at once. Tests that click the map move Vitest's fake clock (`vi.useFakeTimers({ shouldAdvanceTime: true })`, which also lets animations and waits end). A click on a marker reaches MapLibre's map `click` event too (also when a dragged marker is dropped), so clicks inside a `.maplibregl-marker` element are ignored. It is read through `useEffectEvent`, so a new callback on each render does not create the map again. The map knows nothing about control points: `App` decides what a click does.

**Markers:** `markers` is a list of `MapMarker` (`{ id, position, label?, emphasized?, variant? }`), drawn as MapLibre markers once the map has loaded (its `load` event). The map is kept in state after loading, and an effect draws the markers on it: when the list changes, or the map is created again, it removes them all and draws them again, which is simple and cheap for tens of markers. Markers can be dragged only when `onMarkerDragEnd(id, position)` is given; it is called when one is dropped, with the position wrapped as for clicks, and the parent gives the marker its new position. `onMarkerClick(id)` is called when a marker is clicked (MapLibre does not fire it after a drag), and the marker whose id is `selectedMarkerId` is drawn as selected. Each marker is our own element, a circle with its label inside, styled in `src/ui/map/map-view.css` with the light scheme's palette roles: primary (bock) with its content colour, and, when selected, a ring in the primary container (tripel) around it (`box-shadow`). An emphasized marker is a rounded square instead of a circle, with the same colours; `App` emphasizes the control points that are waypoints. Its `variant` (`MapVariant`, ignored on a marker that is not emphasized) changes how it is drawn: `tentative` is hollow, foam with a dashed bock border and a bock label, for something not decided yet; `attention` is filled with the secondary role (straw, the warning role) with a small "!" badge on its corner (`::after`), so it does not rely on colour alone. Selection is always a ring, never a change of fill or shape, so a selected waypoint still looks like a waypoint. The base maps are light in both colour schemes, so the markers always use the light scheme (the `--beer-light-*` variables, see [Theme](#theme)).

**Lines:** `lines` is a list of `MapLine` (`{ id, coordinates, dashed? }`), drawn under the markers once the map has loaded, from one GeoJSON source (`map-view-lines`) and three layers: solid lines in the light scheme's primary (bock, 5 px) over a casing in its content colour (foam, 8 px) that sets them apart from the roads, and dashed lines (3 px, no casing). The first time, the effect adds the source and layers; afterwards it gives the source the new lines with `setData`. A map created again gets them added again.

**Points:** `points` is a list of `MapPoint` (`{ id, position, emphasized?, variant? }`), drawn over the lines from their own source (`map-view-points`) as light circles (foam) with a border in the line colour (bock). Their radius and border grow with the zoom (`interpolate` on `zoom`): hidden up to zoom 12, full size (4 px) from zoom 15, so they do not hide the lines when zoomed out. An `emphasized` point is filled with the line colour (bock) with a light border, like the markers, and shown at every zoom (6 px), so it can also be clicked when zoomed out; emphasized points are drawn over the plain ones (`circle-sort-key`). The `variant` of an emphasized point changes it as for markers (a `match` on the feature's `variant` property): `tentative` is hollow, foam with a thicker (3 px) bock border; `attention` is filled with straw. `App` emphasizes the calculated points that are waypoints. The lines and the points are drawn by one effect, so the points layer is always added after the lines. Line and point colours come from `LIGHT_COLOR_SCHEME` (`@giste/theme`): MapLibre needs colour values, not CSS variables. `onPointClick(id)` is called when the user clicks a point, instead of `onMapClick`: the click handler asks MapLibre for the points drawn within 6 px of the click (`queryRenderedFeatures` on the points layer), since the points are small. The point whose id is `selectedPointId` gets a ring in the primary container (tripel), like a selected marker: a larger circle drawn just under it by its own layer (`map-view-points-selection`, filtered on each point's `selected` property). Points are hidden up to zoom 12, so there a click is always a map click. MapLibre keeps only numeric feature ids, so each point's id is also a feature property, which the query returns.

**Control points:** the [route store](#route-store) keeps the route (a core `Route`: control points and segments), and `App` reads it with `useRouteStore`. A click adds a point at the end (the store's `addControlPoint`, with a new id), dropping a marker moves its point (`moveControlPoint`), and the points are passed to `MapView` as markers numbered in route order (built by the [presenter](#routing) with `useMemo`, so the markers are drawn again only when the points change). Its segments are routed by `useSegmentRouting` (see [Routing](#routing)) and passed to `MapView` as lines (with `useMemo`): a routed segment as its route, a segment that needs routing as a dashed straight line between its two points. The calculated points of each routed segment (all but its first and last, which meet the control points) are passed as points, since any of them may become a waypoint; their ids only tell them apart on the map. The route is saved and opened as a file, see [Roadbook files](#roadbook-files).

**Selection:** `App` keeps what is selected as a `Selection` (`src/ui/selection.ts`), a union by `kind` that roadbook items will join, to edit their tulips. A control point is selected by clicking its marker, and a calculated point of the route by clicking it (once zoomed in, where the points are shown); clicking it again clears the selection. Calculated points have no ids, so a `routePoint` selection keeps the point's segment, index and position, and the map ids of the points are `segment:index` (`routePointMapId`). The indexes change when the route does, so `selectedRoutePoint` checks the point is still at that position; if it is not, nothing is drawn as selected, rather than the wrong point. Clicking the map adds a point and clears the selection; Escape clears it too (Mantine's `useHotkeys`). Dragging a marker keeps it.

**Side panel:** a fixed panel on the left of the map (`AppShell.Navbar`, 360 px, always shown) holds two sections, each scrolling on its own: on top `SidePanel` (`src/ui/side-panel/side-panel.tsx`), as tall as its content up to half the panel, and below it the [waypoint list](#waypoint-list), which takes the rest, so a long list never pushes the selection out of view. `SidePanel` gets the route and the selection. With nothing selected it shows a hint; with a control point selected, its number, its coordinates (five decimals, about a metre, in the app language), a row of icon buttons (`IconAction`, see [Buttons](#buttons)) with its waypoint button and Remove point (a trash can), and a button to clear the selection; with a calculated point selected, the two control points its segment joins, its coordinates and the button to clear the selection. A selected point that is no longer in the route shows the hint. Both kinds of point have a waypoint button, one icon button whose icon and label change: Make waypoint (a flag) marks the point as a waypoint (the store's `setWaypoint`, with a new id), and Remove waypoint (a crossed-out flag), shown instead when it is one, turns it back into a plain point (`removeWaypoint`). The first and last control points are always waypoints: the [route store](#route-store) calls `ensureEndWaypoints` after every change to the control points, so the ends get automatic waypoints, which move to the new end when a point is added or removed. Their Remove waypoint button is disabled, with the reason in its tooltip, double-clicking them leaves their waypoint, and removing an end point does not ask, since its waypoint is automatic. Double-clicking a marker or a calculated point does the same toggle and leaves the point selected (its two clicks have just selected and cleared it). `MapView` reports it with `onMarkerDoubleClick` (a `dblclick` listener on the marker's element) and `onPointDoubleClick` (`pointAt` on the map's `dblclick`), and calls `preventDefault()` on the map's event so MapLibre does not zoom in; a double-click elsewhere still zooms. A waypoint that needs review, because its control point moved (`moveControlPoint` marks it), shows a warning above the waypoint button, This waypoint moved, with a compact Mark as reviewed button (a check mark and its text, in the warning's role) that clears it (`markWaypointReviewed`). A proposed waypoint (from the router's suggestions, see [Routing](#routing)) shows two icon buttons instead of Remove waypoint, explained by their tooltips: Accept waypoint (a flag with a check mark, the store's `acceptWaypoint`) and Dismiss waypoint (a flag with a cross, `removeWaypoint`). Double-clicking a proposed waypoint dismisses it, as it removes any waypoint. Double-clicking a routed line away from its points adds a waypoint there, such as a petrol station on a straight road with no calculated point: `MapView` reports it with `onLineDoubleClick` (`lineAt` on the map's `dblclick`, within 4 px of a line, after markers and points), `App` finds the segment from the line (`SegmentMapLine.segment`) and calls the store's `addWaypointOnLine`, then selects the new point. The map does not zoom. Delete, or Backspace (labelled "delete" on Mac keyboards), removes the selected point too. Removing a control point that is a waypoint the user made, with the button or the keys, first asks for confirmation (`ConfirmRemoveWaypointModal` in `src/ui/route/`), since its waypoint goes with it; `App` keeps the point waiting for the answer in state. Remove point uses the secondary role, not the error one: removing a point is a routine edit. Above that, it shows one alert for each segment that could not be routed (see [Routing](#routing)). The roadbook and the tulip editor will live in this panel.

**MapLibre's worker:** MapLibre decodes vector tiles in a Web Worker, and by default looks for the worker file next to its own main file. Vite moves that file when it bundles MapLibre, so `src/ui/map/maplibre-worker.ts` (imported once in `src/main.tsx`) gives MapLibre the worker's real URL with `setWorkerUrl()`, using Vite's `?worker&url` import. Without it, only the raster relief appears and the console shows "Worker failed to load".

MapLibre is used directly, not wrapped (AGENTS.md §4): later features get the `MapLibreMap` instance and add their own sources and layers.

### Waypoint list

`WaypointList` (`src/ui/side-panel/waypoint-list.tsx`) shows the route's waypoints in route order, in a table whose column titles stay visible while it scrolls: the waypoint's number, its total (from the start) and its distance from the previous waypoint. `App` computes them with core's `waypointDistances` (in a `useMemo` on the route), so the numbers already match like a rally odometer's. A distance not known yet, after a segment that needs routing, shows "Calculating…". Proposed waypoints are dimmed, waypoints that need review show a warning icon, and the selected point's row is highlighted (`aria-selected`). Clicking a row, or its number button with the keyboard, selects its point, as a click on the map does; nothing is shown with no waypoints. The tulips will replace this list in the roadbook.

`useFormatDistance` (`src/ui/use-format-distance.ts`) formats metres as kilometres with two decimals in the app language (`1.23 km`, `1,23 km`). Like an odometer it rounds down, never to the nearest, so it shows a hundredth only once it has been covered.

### Future base maps

Satellite imagery:

- Spain: PNOA orthophotos from the IGN (WMTS, CC BY 4.0, attribution "© PNOA – IGN"), limited to Spain with `bounds`.
- Rest of the world: Esri World Imagery through the ArcGIS Location Platform (`ibasemaps-api.arcgis.com`, needs the user's token).
- Hybrid view: road and label layers on top of the satellite imagery.

**Generic code:** `src/ui/map/` contains only generic map code (base maps, the map component, the layer selector), with no roadbook terms, so that it can become a reusable package (AGENTS.md §4.3) once its API is stable. Roadbook-specific layers and interactions go elsewhere (for example `src/ui/route/`).

## Roadbook files

The roadbook is saved and opened as a JSON file of the format in `@roadbook-maker/format` (MVP step 7). The user owns the file; nothing is kept in the browser yet (autosave comes later).

- **Buttons:** Open and Save, icon buttons in the title bar (`src/ui/roadbook-file/roadbook-file-actions.tsx`). Save downloads the route as `roadbook.json` (core's `serializeRoute`), and is disabled while there is no route. Open is a Mantine `FileButton` that accepts JSON files; it reads the picked file and gives its text to the store's `openRoadbook`; `App` then clears the selection, which was about the old route, and moves the map to the new route (`routeMapBounds` of the route presenter, passed to `MapView` as `focusBounds`), unless it has no points. The area has a margin of `ROUTE_MARGIN` (10 %) of the route's width and height on each side, so long and short routes get the same room around them. The file input is cleared after each pick, so the same file can be opened again.
- **Replacing a route:** when a route is drawn, a dialog (`ConfirmReplaceRouteModal`) asks before the file's route replaces it, once the file has been read. It asks after the pick, not before, because a browser opens a file picker only during a click. It asks whenever a route is drawn, even if it was just saved: knowing about unsaved changes comes with autosave.
- **Errors:** a file that cannot be opened is explained in an error alert at the top of the side panel (`OpenRoadbookAlert`), until it is closed or a file is opened: it could not be read; it is not a roadbook (`invalidJson`, `invalidFormat`); it is damaged (`inconsistentRoute`); or a newer version of the app saved it (`unsupportedVersion`, with the format version). Each is logged as a warning with its kind, and an opened file as info.
- **Port and adapter:** `RoadbookFiles` (`src/ports/roadbook-files.ts`) saves a text as a file and reads a picked file (`unreadable` if it cannot). `browserRoadbookFiles` (`src/infrastructure/files/browser-roadbook-files.ts`) uses what every supported browser has: a download (an object URL and a link with `download`, freed once the download starts) and `Blob.text()`. `RoadbookFilesProvider` (`src/ui/roadbook-files-context.tsx`) gives it to the components. The File System Access API, which can save back to the opened file but only in Chromium, may come later, with this as its fallback.

## Routing

How routes are snapped to roads (MVP step 4). Routing by segment, drawing the lines and their calculated points, and showing failures work. Still planned: inserting a point on the line, manual segments, moving or deleting calculated points, and storing the geometry in the roadbook. Moved here from AGENTS.md.

- **First provider:** OpenRouteService Directions API, run by HeiGIT, at `https://api.heigit.org/openrouteservice/v2/directions` (the old host `api.openrouteservice.org` was removed in November 2026), with the user's API key. Users get a key with a free HeiGIT account at `https://account.heigit.org/signup`. It sits behind the `RoutingService` port, so GraphHopper (hosted API, or our own engine with custom models) or Esri can be added later.
- **How it works:**
  - The user places **control points** in order. The route is made of **segments**, one between each two consecutive control points, and each segment is routed on its own: the router gets its two points and returns its line.
  - **Only the segments a change touches are routed again**, so everything else on the route (tulips, totals, hand edits of the line) survives: adding a point at the end routes the segment from the last point to it; moving a point, the segments before and after it; deleting a point, a new segment from the previous point to the next one. The first or last point has only one segment.
  - Every point of a routed line (a calculated point) is drawn and may become a roadbook waypoint. The user can also move or delete calculated points to adjust the line; deleting one never routes anything.
  - Click on the line: insert an intermediate point (later). Changes are routed with a debounce (about 300 ms).
  - Each segment has a mode: `"routed"`, or `"manual"` (a straight line or drawn by hand, for tracks the router does not know).
- **The resulting geometry is stored in the roadbook.** Opening a roadbook never re-routes it.
- **Self-contained folder:** `src/routing/` holds the `RoutingService` port, the provider descriptions and the adapters, together and not split across `ports/` and `infrastructure/`. It does not import React, the UI or roadbook terms, and only the rest of the app imports from it. Once the OpenRouteService adapter works and the API is stable, it is meant to become a reusable package, `@giste/routing`, with `GeoPoint` moved to a `@giste/geo` package that both it and `roadbook-core` use (both need approval, AGENTS.md §4).
- **Providers** (`src/routing/routing-providers.ts`): `ROUTING_PROVIDERS` describes each provider by id: its product name and what it needs from the user (`auth`: `none`, or `apiKey` with a sign-up link). `RoutingProviderId` comes from `ROUTING_PROVIDER_IDS`. For now there is only OpenRouteService.
- **The port** (`src/routing/routing-service.ts`): `RoutingService.route(from, to)` takes two `GeoPoint`s from `roadbook-core`, the ends of one segment, and resolves to a `Result`: a `RoutedPath` (the line's coordinates, also as `GeoPoint`s, as the router placed them on the roads; distances are computed from the geometry, not taken from the provider; and `suggestedWaypoints`, indexes into those coordinates where the provider suggests a waypoint, such as at a turn, chosen by the adapter) or a `RoutingError` (`network`, `invalidKey`, `quotaExceeded`, `noRouteFound`, `serviceError`). It never rejects. Each adapter converts to and from its provider's format. Elevation and cancelling a request are left out until they are needed.
- **The OpenRouteService adapter** (`src/routing/openrouteservice/`): `OpenRouteServiceRouting` implements the port. It is created with the user's key (and, in tests, a fake `fetch`); when the key changes, the app creates a new one.
  - **Request:** `POST https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson`, with the two points as `[lon, lat]` and the raw key in the `Authorization` header (no `Bearer`). The profile is fixed to `driving-car` for now.
  - **Success:** `parseDirectionsResponse` reads the GeoJSON body. It trusts nothing: every coordinate goes through `geoPoint`, and the line must have at least one. Anything else is a `serviceError`. The suggested waypoints come from the steps (`properties.segments[].steps[]`): each step whose `type` is a turn (left, right, sharp, slight), entering a roundabout, a U-turn or keeping left or right gives the first of its `way_points`. Straight on, leaving a roundabout, the departure and the goal give none. A step that is not as expected is skipped, not an error.
  - **Errors:** `mapErrorResponse` reads both error body shapes, `{ error: "message" }` (API gateway) and `{ error: { code, message } }` (routing engine). 401 (no key) and 403 (wrong key) are `invalidKey`, except a 403 whose message mentions the quota (daily limit), which is `quotaExceeded` like 429 (per-minute limit). Codes 2009 (route not found) and 2010 (point more than 350 m from a road) are `noRouteFound`; anything else is a `serviceError`. If `fetch` rejects (no answer, for example offline), the result is `network`.
  - **Limits:** at most 50 coordinates per request; each request has two, so routing by segment never reaches it.
- **Creating a service** (`src/routing/create-routing-service.ts`): `createRoutingService(providerId, apiKey)` returns the adapter of a provider, so the rest of the app does not need to know which one it uses. It keeps a `Record` of factories, so a new provider id does not compile until it has one.
- **The service in the app** (`src/ui/routing-service-context.tsx`): components get a `RoutingServiceFactory` from `useRoutingServiceFactory()`: `src/main.tsx` gives `createRoutingService`, tests give `FakeRoutingServices`.
- **Routing the segments** (`src/ui/route/use-segment-routing.ts`): `useSegmentRouting(route, onRouted)` routes each segment of the core `Route` that needs routing, with the saved OpenRouteService key, and reports each `RoutedPath` (the line and its suggested waypoints); `App` passes it to the store's `applyRouting`, which gives it to the segment with `setSegmentGeometry`, which ignores a line for a segment whose points moved meanwhile. It routes once the segments that need routing have stayed the same for `ROUTE_DEBOUNCE_MS` (300 ms, Mantine's `useDebouncedValue`), never asks for a segment twice at the same time (the requests in flight are kept in a ref, by both ends' id and position), and does not ask again for a segment that failed until it changes or the key changes, so failures do not use up the quota. It returns the failures of the segments that still need routing.
- **Showing failures** (`src/ui/route/route-failures.tsx`): `RouteFailures` shows one alert per failed segment at the top of the side panel: the numbers of its two points, as the markers show them, and what the error means and what to do (`routeFailures` messages, one per `RoutingError` kind; the key is built from the kind, so a new kind does not compile without a message). Since a failed segment is not routed again until it changes, the messages tell the user to move one of its points to try again. The segment stays a dashed line on the map.
- **Drawing the route** (`src/ui/route/route-map-presenter.ts`): pure functions that turn the route into what `MapView` draws: `controlPointMarkers` (a numbered marker per control point), `segmentLines` (each segment's routed line, or a dashed straight line while it needs routing, with its segment index) and `calculatedMapPoints` (the inner points of each routed line, with their segment and index). Waypoints are emphasized, with a `variant` from their status: `proposed` is `tentative`, `needsReview` is `attention`, `confirmed` has none. `App` calls them inside `useMemo`, so each list stays the same object until its part of the route changes.
- **Waypoints dropped by routing** (`src/ui/route/dropped-waypoints-alert.tsx`): when a segment gets its new line, the store's `applyRouting` counts the waypoints it dropped (`droppedWaypoints`, on the current route) in `droppedCount`, and `DroppedWaypointsAlert` says how many at the top of the side panel ("2 waypoints were removed", with an ICU plural). The count adds up until the user closes the alert: it is about lost work, so it does not go away on its own.
- **Checking a key** (`src/routing/check-api-key.ts`): `checkApiKey(service)` asks for a short route in the centre of Madrid, which costs one request from the key's quota, and returns a `KeyCheck`: `valid` (also when no route is found, since the key was accepted), `invalidKey`, `quotaExceeded`, or `unchecked` (`network` or `serviceError`: the service could not be reached or failed). It never rejects.

## Settings

The user's settings (AGENTS.md §7.2). So far, only the app theme.

- **Model** (`src/ports/settings-storage.ts`): `AppSettings` (`colorScheme`: `'light'`, `'dark'` or `'auto'`, the system's), `DEFAULT_SETTINGS` (`auto`) and the `SettingsStorage` port: `load()` never fails, `save(settings)` returns a `Result` with `storageUnavailable`. The model has no version: that is the stored format's business.
- **Storage** (`src/infrastructure/storage/settings-storage.ts`): one localStorage entry, `roadbook-maker.settings`, holding `{ "version": 1, "colorScheme": "dark" }`. `parseStoredSettings` never throws: no entry, text that is not JSON, or an unknown version give all the defaults; a missing or unknown value gives that setting's default and keeps the others. So a new setting with a default needs no new version; increase `SETTINGS_VERSION` only when old data cannot be read as is.
- **Store** (`src/state/settings-store.ts`): `createSettingsStore(storage)` starts with `storage.load()`. `setColorScheme(scheme)` changes the state at once and then saves; it returns the save's `Result`, so the UI can say the choice will not be remembered. `SettingsStoreProvider` gives it to the app; components read it with `useSettingsStore(selector)`, and `useSettingsStoreApi()` gives the store itself, for code that subscribes outside React.
- **App theme:** `ThemeProvider` gives Mantine `settingsColorSchemeManager(store)` (`src/ui/theme/settings-color-scheme-manager.ts`), a `MantineColorSchemeManager` that reads the scheme from the store and tells Mantine of every change (`store.subscribe`). The control (`ColorSchemeControl`) only calls `setColorScheme`. Known limit: on reload, the page can show the system scheme for a moment before the saved one, because Mantine's `ColorSchemeScript` reads only its own storage entry.
- **The settings modal** (`src/ui/settings/settings-button.tsx`): its title in the `primary` role, bold, at `h3` size. Every setting follows one pattern:
  - Settings are grouped in a `SettingsSection` (`src/ui/settings/settings-section.tsx`): a heading (`h3`, `h5` size, in `primary`, as Roadbook Navigator's section titles) that names a `section` region. So far: **Appearance** (App theme) and **Routing** (the providers' credentials).
  - Each setting has Mantine's label and description (`Input.Wrapper`, or the input's own `label` and `description`), so they all look alike. A setting that is a group of options, like the theme, uses `labelElement="div"` and points to them with `aria-labelledby` and `aria-describedby`.
  - A choice among a few options is a `SegmentedControl` as wide as the modal. Its options can be icons alone, with their name in a tooltip and in `VisuallyHidden` text for screen readers.
  - Messages are grouped the same way: `settings.<section>.<setting>.*`, for example `settings.appearance.appTheme.label`.
- **More routing providers (planned, not built):** when a second provider arrives, add a `routingProvider` setting (default OpenRouteService). The Routing section then shows a selector for it, and only the chosen provider's credentials below; the other providers' keys stay saved. Settings version 1 does not change.

## API keys

How users enter their own keys (BYOK, MVP step 3). Moved here from AGENTS.md.

- **Settings:** the settings button in the title bar (`src/ui/settings/settings-button.tsx`) opens a modal whose Routing section has a `ProviderCredentialsForm` per routing provider (see [Settings](#settings)). The form shows what the provider's `auth` asks for: for an API key, a password input, a link to get a key, "Remember on this device" (checked by default), and Save and Remove buttons.
- **Storage:** the `ApiKeyStorage` port and its `KeyStorageError` (`src/ports/api-key-storage.ts`), implemented by `browserApiKeyStorage` (`src/infrastructure/storage/api-key-storage.ts`), which `src/main.tsx` gives to the app: only in the browser, one entry per provider, `roadbook-maker.apiKey.<providerId>`, in localStorage ("remember on this device") or sessionStorage (this session only), never both. Storage failures never throw: reading falls back to no key, and saving or removing returns `storageUnavailable`.
- **In the app** (`src/ui/api-key-context.tsx`): `ApiKeyProvider` loads every provider's key once; `useApiKey(providerId)` gives `{ key, save, clear }`. If the browser blocks storage, the key still works until the tab is closed, and the form tells the user.
- **Checked before saving:** Save first checks the key with the provider (`checkApiKey`, one test route). While it waits, Save shows a spinner and is disabled. Only a key the provider rejects (`invalidKey`) is blocked: it is not saved and the form shows an error. A key whose quota is used up (`quotaExceeded`), or that could not be checked (`unchecked`), is saved with a warning, since it may well be valid.
- **The checker is injected** (`src/ui/key-checker-context.tsx`): the form gets a `KeyChecker` from `useKeyChecker()`, given by `KeyCheckerProvider`. `src/main.tsx` builds the real one from `createRoutingService` and `checkApiKey`; tests give a fake, so the form never calls the network in tests.
- The app works without a key: map, manual segments, tulip editing, open and save. It asks for a key only when the user tries to route.

## Logging

The editor logs through `@giste/logger` (AGENTS.md §7.3). ESLint forbids `console` in this package.

- **Policy** (`src/infrastructure/logging/app-logger.ts`): messages are prefixed `[roadbook-maker]`. Every level is written in development (`pnpm dev`); in the production build only warnings and errors, unless debug logging is on.
- **Debug logging in production:** run `localStorage.setItem('roadbook-maker.debug', 'true')` in the browser console and reload. Remove the entry to turn it off. If the browser blocks storage, debug logging stays off and the app still starts.
- **Getting the logger:** `src/main.tsx` wraps the app in a `LoggerProvider`; components call `useLogger()` (`src/ui/logger-context.tsx`). It throws if there is no provider, which is a programming error.
- **What is logged so far:** errors that MapLibre reports (`MapView`), such as a style or tiles that cannot be loaded. Showing them to the user comes with i18n.

## Theme

`src/ui/theme/mantine-theme.ts` is the Mantine adapter of the beer palette from `@giste/theme` (AGENTS.md §7.1). It lives here until another app needs it; then it moves to its own reusable package.

- **`beerTheme`:** the beer shades as Mantine colors (`bock`, `tripel`, `straw`, `sage`, `kriek`), and the palette's Material 3 roles as Mantine colors made of them: `primary`, `secondary` (straw), `tertiary` (sage) and `error` (kriek). Components name a role (`color="secondary"`), never a beer. `primary` is a virtual color: bock in the light scheme, tripel in the dark one, as in Roadbook Navigator.
- **Messages in alerts:** every alert the app shows is a `ToneAlert` (`src/ui/tone-alert.tsx`), a Mantine `Alert` with a `tone` instead of a color: `success` (the `tertiary` role, sage), `warning` (`secondary`, straw) or `error` (`error`, kriek). Errors have the `alert` role, which screen readers read out at once; successes and warnings have `status`, read when the reader is free. Routing failures are errors, waypoints removed by routing are a warning, and the results of saving a key have the tone of each result.
- **`beerCssVariablesResolver`:** sets Mantine's CSS variables from the palette roles of each scheme: body and text from `surface` and `onSurface`, `error`, the exact `primary` and `onPrimary`, and the default and disabled variants from the surface containers and outlines. Mantine merges them over its defaults. It also sets, for each scheme, `--beer-<role>`, `--beer-on-<role>`, `--beer-<role>-container` and `--beer-on-<role>-container` for the four roles, and `--beer-outline`, for `beerVariantColorResolver`; and `--beer-light-primary`, `--beer-light-on-primary`, `--beer-light-primary-container`, `--beer-light-on-primary-container`, `--beer-light-secondary` and `--beer-light-on-secondary` to the light scheme's roles in both schemes, for what is drawn on the base maps, which are always light.
- **`beerVariantColorResolver`:** decides, once for the whole app, the colors of Mantine's variants for the four roles, in every component that has `variant` and `color` (Button, Alert, ActionIcon, Badge, …). `filled` is the role with its content color (`primary` and `onPrimary`); `light` is the role's container with its content color (`errorContainer` and `onErrorContainer`), so alerts and tonal buttons stand apart from the surface; `outline` and `subtle` draw the role's color as text, with the `outline` role as the border of `outline`. On hover, a layer of the content color at 8% (`color-mix`), as Material 3 state layers. Mantine calls it once for both schemes, so it returns `--beer-*` variables, which `beerCssVariablesResolver` sets for each scheme. Other colors, colors with a shade (`secondary.3`) and other variants (`default`, …) keep Mantine's own. Before it, Mantine drew every variant from a single shade per scheme with white text, which gave unreadable filled buttons in the dark scheme and alerts tinted only 10% over the panel.
- **`ThemeProvider`** (`src/ui/theme/theme-provider.tsx`): a `MantineProvider` with the beer theme, in the color scheme of the settings (see [Settings](#settings)): the system's by default. It needs a `SettingsStoreProvider` above it. `src/main.tsx` wraps the app in it, after importing Mantine's styles (`@mantine/core/styles.css`), and so does `renderWithProviders` in tests.
- **Component defaults:** `beerTheme.components` sets `SegmentedControl` as Roadbook Navigator's segmented buttons: the selected option filled with `primary` and its content in `onPrimary` (`--sc-color`, `--sc-label-color`), no shadow, and in `segmented-control.module.css` an outlined control on the surface with options in the text colour, instead of Mantine's grays.
- **Tests:** `mantine-theme.test.ts` draws every variant of every role in both schemes, resolves its `--beer-*` variables with the scheme's values, and checks that its text reaches WCAG AA contrast (4.5:1) on its background. jsdom has no `window.matchMedia`, which Mantine needs; `src/test-setup.ts` adds a stub, so tests always see the light scheme.

## Buttons

The rule for every action in the app, so the same kind of action always looks the same and the side panel stays calm as it fills up.

**Same shape, different emphasis.** Every button has Mantine's default size and radius. What changes is its emphasis, through its `variant`, and its meaning, through a role `color` (see [Theme](#theme)). The eye goes first to the strongest button, so there is **at most one `filled` button per area** (a panel section, a form, a dialog).

| Emphasis | Variant             | Use                                                                   |
| -------- | ------------------- | --------------------------------------------------------------------- |
| High     | `filled`            | The main action of an area: Save in a form, Remove in a confirmation. |
| Medium   | `light` (tonal)     | Frequent actions that are not the main one: the point actions.        |
| Low      | `subtle`, `default` | Cancel, close, and actions in the title bar.                          |

`outline` is not used for now: `light` and `subtle` cover its place.

**Roles.** `primary` for most actions. `error` only where the user confirms losing work, such as Remove in the confirmation dialog; routine edits, such as removing a point, are not errors. Inside an alert, an action takes the alert's role, so it matches its message.

**Icon, text, or both.**

- **Icon button** (`ActionIcon`, icons from `@tabler/icons-react`): frequent actions with a well-known icon, in places that repeat or get crowded: the actions of the selected point, and later the rows of the roadbook and the tulip editor's tools.
- **Text button** (`Button`): the main action of a form or dialog, and actions with no obvious icon or that are rarely used.
- **Icon and text** (`Button` with `leftSection`, `size="compact-sm"`): an action that must be clear in a small space, such as the action of an alert.

**Every icon button is an `IconAction`** (`src/ui/icon-action.tsx`): an `ActionIcon` whose `label` is both its accessible name (`aria-label`) and its `Tooltip`, so screen readers and mouse users both know what it does. The tooltip opens on hover and on keyboard focus (Mantine's opens only on hover by default). It is `light` unless another variant is given. With a `disabledReason`, it is disabled and its tooltip says why: it uses `data-disabled` and `aria-disabled` rather than `disabled`, as Mantine recommends for buttons with a tooltip, so it stays focusable and its tooltip still opens, and the tooltip is its accessible description.

**Where the app uses each:**

| Where                          | Action                         | Looks like                                           |
| ------------------------------ | ------------------------------ | ---------------------------------------------------- |
| Title bar                      | Open, Save, Settings           | Icon, `subtle`                                       |
| Selected point                 | Clear the selection            | Icon (×), Mantine's `CloseButton`                    |
| Selected point                 | Make waypoint, Remove waypoint | Icon, `light` primary; the icon and label change     |
| Selected control point         | Remove point                   | Icon, `light` secondary                              |
| Warning about a moved waypoint | Mark as reviewed               | Icon and text, `filled` secondary (the alert's role) |
| Settings form                  | Save, Remove                   | Text, `filled` primary; text, `default`              |
| Confirmation dialogs           | Remove or Open, Cancel         | Text, `filled` error; text, `default`                |

## Translations

The editor uses [use-intl](https://next-intl.dev/docs/environments/core-library) with ICU messages, in English (reference) and Spanish (AGENTS.md §8).

- **Messages:** `src/i18n/messages/en.json` and `es.json`, grouped by area. `messages.test.ts` checks that every language has exactly the keys of English.
- **Typed keys:** `src/i18n/use-intl-config.d.ts` gives use-intl the shape of `en.json`, so `t('no.such.key')` is a type error.
- **Language:** `chooseLocale(navigator.languages)` (`src/i18n/locales.ts`) takes the first supported language the browser prefers, else English. `src/main.tsx` also sets `<html lang>`. Choosing it in the settings comes later.
- **Provider:** `I18nProvider` wraps use-intl's `IntlProvider`. A missing or broken message is logged as an error and its key is shown. `renderWithProviders` renders in English.
- **Translated so far:** MapLibre's own texts (`map.*`): the zoom and compass tooltips, the attribution button (MapLibre also lists `AttributionControl.MapFeedback`, but never shows it) and the map's label for screen readers. `MapView` passes them as MapLibre's `locale` option, so changing the language creates the map again.
- **Not translated:** the app's name (`APP_NAME` in `src/app-info.ts`) and other product names.

## Design decisions

- **Layers are checked by ESLint.** `eslint.config.js` forbids each folder of `src/` the imports that would point outwards (AGENTS.md §4): `ui` never imports `infrastructure`; `state` never imports `ui` or `infrastructure`; `application` and `ports` never import `ui`, `state` or `infrastructure`; `infrastructure` never imports `ui`, `state` or `application`. None of them imports the routing adapters (`src/routing/openrouteservice/`, `create-routing-service`), which only `src/main.tsx` does. Types shared across layers, such as an adapter's error, live in its port.

- **`src/main.tsx` throws if `#root` is missing.** It is a programming error (`index.html` always has it), so it is not modelled as a `Result`, and no non-null assertion (`!`) is needed.

## Testing

- Tests run in **jsdom**, a simulated browser, configured in `vite.config.ts`. `src/test-setup.ts` adds the jest-dom matchers (`toBeInTheDocument()`, …) and cleans the page after each test.
- Components are tested with **Testing Library**, finding elements the way a user does: by role, label or visible text (AGENTS.md §10.2).
- **Render components with `renderWithProviders()`** (`src/test/render.tsx`): it wraps them in the providers of `src/main.tsx`, with fakes, and returns the fakes so tests can check what was logged, saved or checked: `FakeLogger`, a settings store with a `FakeSettingsStorage`, `FakeApiKeyStorage`, `FakeKeyChecker`, `FakeRoutingServices` (each route request waits until the test answers it) and `FakeRoadbookFiles` (records what was saved; reads a file's text unless `readResult` says otherwise). Pass `settingsStore`, `apiKeyStorage` or `keyChecker` to start from a given state, for example a `FakeKeyChecker` whose `result` is `invalidKey`.
- **MapLibre is faked in every test:** jsdom has no WebGL, so `src/test-setup.ts` replaces `maplibre-gl` with `src/test/fake-maplibre.ts`. Tests check what our code asks MapLibre to do (options, controls, event listeners, removal) through `FakeMapLibreMap.instances`, and can trigger MapLibre events with `fire()`. Check the real map by eye with `pnpm dev`.
- **Routing tests use a fake `fetch`** and make no network calls. The opt-in tests in `openrouteservice-routing.integration.test.ts` call the real OpenRouteService API: they run only when the `ORS_API_KEY` environment variable holds a key, and are skipped otherwise (CI included). Each run makes two requests from the key's quota.
- **jsdom lacks some browser APIs** that Mantine uses, so `src/test-setup.ts` stubs `matchMedia` (no media query matches: light scheme) and `ResizeObserver` (never reports a change: jsdom does no layout).
- ESLint enforces the Rules of Hooks for every file in this package.

```sh
pnpm --filter @roadbook-maker/editor test          # run once
pnpm --filter @roadbook-maker/editor exec vitest   # watch mode
ORS_API_KEY=your-key pnpm --filter @roadbook-maker/editor exec vitest run integration   # real API
```
