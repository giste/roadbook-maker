// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import './app.css';

import type { LngLatBoundsLike } from 'maplibre-gl';

import { DEFAULT_BASE_MAP } from './ui/map/base-maps';
import { MapView } from './ui/map/map-view';

/**
 * The area shown when the editor opens: mainland Spain and the Balearic Islands,
 * where the app is mostly used (AGENTS.md §1.1).
 */
const INITIAL_BOUNDS: LngLatBoundsLike = [
  [-9.5, 35.9],
  [4.4, 43.9],
];

/**
 * The root component of the editor: a title bar and the map, which fills the rest of
 * the window.
 */
export function App() {
  return (
    <div className="app">
      <header className="app-header">
        <h1>Roadbook Maker</h1>
      </header>
      <main className="app-main">
        <MapView baseMap={DEFAULT_BASE_MAP} initialBounds={INITIAL_BOUNDS} />
      </main>
    </div>
  );
}
