// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import './app.css';

import { AppShell, Group, Title } from '@mantine/core';
import {
  addControlPoint,
  type ControlPoint,
  controlPointId,
  type GeoPoint,
  moveControlPoint,
} from '@roadbook-maker/core';
import type { LngLatBoundsLike } from 'maplibre-gl';
import { useState } from 'react';

import { APP_NAME } from './app-info';
import { DEFAULT_BASE_MAP } from './ui/map/base-maps';
import { MapView } from './ui/map/map-view';
import { SettingsButton } from './ui/settings/settings-button';

/**
 * The area shown when the editor opens: mainland Spain and the Balearic Islands,
 * where the app is mostly used (AGENTS.md §1.1).
 */
const INITIAL_BOUNDS: LngLatBoundsLike = [
  [-9.5, 35.9],
  [4.4, 43.9],
];

/**
 * The height of the title bar: pixels at the browser's default font size. Mantine
 * converts it to rem (56 is 3.5rem), so the bar grows with the user's font size.
 */
const HEADER_HEIGHT = 56;

/**
 * The root component of the editor: a title bar, with the settings button, and the map,
 * which fills the rest of the window. A click on the map adds a control point at the end
 * of the route, drawn as a marker; dragging a marker moves its point.
 */
export function App() {
  // The control points of the route, in order. App keeps them, and gives them to the map.
  const [controlPoints, setControlPoints] = useState<readonly ControlPoint[]>([]);

  function handleMapClick(position: GeoPoint) {
    const point: ControlPoint = { id: controlPointId(crypto.randomUUID()), position };
    // The updater form gets the current list, so quick clicks never lose a point.
    setControlPoints((points) => addControlPoint(points, point));
  }

  function handleMarkerDragEnd(id: string, position: GeoPoint) {
    // The markers are the control points, so their ids are control point ids.
    setControlPoints((points) => moveControlPoint(points, controlPointId(id), position));
  }

  return (
    // AppShell lays out the page: a fixed header, and a main area below it.
    <AppShell header={{ height: HEADER_HEIGHT }}>
      <AppShell.Header>
        {/* The app name on the left, the settings button on the right. */}
        <Group h="100%" px="md" justify="space-between">
          <Title order={1} size="h3">
            {APP_NAME}
          </Title>
          <SettingsButton />
        </Group>
      </AppShell.Header>
      {/* The main area is the whole window height, and AppShell pads it below the
          header, so the map fills exactly the space left. */}
      <AppShell.Main h="100dvh">
        {/* A ControlPoint has an id and a position, so it is a MapMarker as it is. */}
        <MapView
          baseMap={DEFAULT_BASE_MAP}
          initialBounds={INITIAL_BOUNDS}
          markers={controlPoints}
          onMapClick={handleMapClick}
          onMarkerDragEnd={handleMarkerDragEnd}
        />
      </AppShell.Main>
    </AppShell>
  );
}
