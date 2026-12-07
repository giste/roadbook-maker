// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

// Tells MapLibre where its Web Worker is. Import this module once, before any map is
// created (see src/main.tsx).
//
// MapLibre decodes vector tiles in a worker, and by default looks for the worker file
// next to its own main file. Vite pre-bundles maplibre-gl in development and bundles it
// in production, so that file is not where MapLibre expects it: the worker fails to
// load, and vector tiles (roads, places, labels) never appear. `?worker&url` makes Vite
// bundle the worker with its imports and gives its URL.

import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

setWorkerUrl(workerUrl);
