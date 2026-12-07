// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * A base map the user can choose: the map drawn under the route (AGENTS.md §4.1).
 *
 * Only vector base maps exist so far. A vector style declares its own attribution in its
 * sources, and MapLibre shows it automatically, so no attribution is stored here. Raster
 * base maps (for example satellite imagery) will add a `type: 'raster'` variant with a tile
 * URL and an explicit attribution.
 */
export interface BaseMap {
  /** Stable identifier, used to store the user's choice in the settings. */
  readonly id: string;
  /** Name shown in the layer selector. A product name, so it is not translated. */
  readonly name: string;
  /** Vector tiles, drawn by MapLibre from a style. */
  readonly type: 'vector';
  /** URL of the MapLibre style document. */
  readonly styleUrl: string;
}

const OPENFREEMAP_LIBERTY: BaseMap = {
  id: 'openfreemap-liberty',
  name: 'OpenFreeMap Liberty',
  type: 'vector',
  styleUrl: 'https://tiles.openfreemap.org/styles/liberty',
};

const OPENFREEMAP_BRIGHT: BaseMap = {
  id: 'openfreemap-bright',
  name: 'OpenFreeMap Bright',
  type: 'vector',
  styleUrl: 'https://tiles.openfreemap.org/styles/bright',
};

const OPENFREEMAP_POSITRON: BaseMap = {
  id: 'openfreemap-positron',
  name: 'OpenFreeMap Positron',
  type: 'vector',
  styleUrl: 'https://tiles.openfreemap.org/styles/positron',
};

/** The base map used until the user chooses another one. */
export const DEFAULT_BASE_MAP: BaseMap = OPENFREEMAP_LIBERTY;

/**
 * Every base map the user can choose, in the order the layer selector shows them.
 * To add a base map, add an entry here.
 */
export const BASE_MAPS: readonly BaseMap[] = [
  OPENFREEMAP_LIBERTY,
  OPENFREEMAP_BRIGHT,
  OPENFREEMAP_POSITRON,
];

/**
 * Finds a base map by its id.
 *
 * @param id - The id of the base map, usually read from the stored settings.
 * @returns The base map with that id, or {@link DEFAULT_BASE_MAP} if there is none, for
 *   example when the stored id belongs to a base map that no longer exists.
 */
export function getBaseMap(id: string): BaseMap {
  return BASE_MAPS.find((baseMap) => baseMap.id === id) ?? DEFAULT_BASE_MAP;
}
