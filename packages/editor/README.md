# @roadbook-maker/editor

The Roadbook Maker web app: React, built and served with Vite.

## Responsibility

The user interface and everything that needs the browser: the map, the tulip editor, settings, local storage, files and calls to external services. Domain logic and calculations live in `@roadbook-maker/core`.

## Structure

Only `src/main.tsx` (entry point) and `src/app.tsx` (root component) exist so far. The layers in AGENTS.md §4 are created when first needed:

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

## Design decisions

- **`src/main.tsx` throws if `#root` is missing.** It is a programming error (`index.html` always has it), so it is not modelled as a `Result`, and no non-null assertion (`!`) is needed.

## Testing

- Tests run in **jsdom**, a simulated browser, configured in `vite.config.ts`. `src/test-setup.ts` adds the jest-dom matchers (`toBeInTheDocument()`, …) and cleans the page after each test.
- Components are tested with **Testing Library**, finding elements the way a user does: by role, label or visible text (AGENTS.md §10.2).
- ESLint enforces the Rules of Hooks for every file in this package.

```sh
pnpm --filter @roadbook-maker/editor test          # run once
pnpm --filter @roadbook-maker/editor exec vitest   # watch mode
```
