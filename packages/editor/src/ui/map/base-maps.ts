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
  /**
   * URL of the style to draw it with when the map is dark, if it has one. A base map without
   * it is drawn with `styleUrl` in both schemes.
   */
  readonly darkStyleUrl?: string;
}

/** Whether the map is drawn light or dark. */
export type MapColorScheme = 'light' | 'dark';

const OPENFREEMAP_LIBERTY: BaseMap = {
  id: 'openfreemap-liberty',
  name: 'OpenFreeMap Liberty',
  type: 'vector',
  styleUrl: 'https://tiles.openfreemap.org/styles/liberty',
  // Chosen by trying OpenFreeMap's and CARTO's dark styles: dark blue-grey, from the same
  // provider and tiles, with no key.
  darkStyleUrl: 'https://tiles.openfreemap.org/styles/fiord',
};

/** The base map used until the user chooses another one. */
export const DEFAULT_BASE_MAP: BaseMap = OPENFREEMAP_LIBERTY;

/**
 * Every base map the user can choose, in the order the layer selector shows them.
 * To add a base map, add an entry here.
 */
export const BASE_MAPS: readonly BaseMap[] = [OPENFREEMAP_LIBERTY];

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

/**
 * The style to draw a base map with, in a color scheme.
 *
 * @param baseMap - The base map.
 * @param scheme - Whether the map is drawn light or dark.
 * @returns Its dark style when the scheme is dark and it has one, else its style.
 */
export function styleUrlFor(baseMap: BaseMap, scheme: MapColorScheme): string {
  return scheme === 'dark' ? (baseMap.darkStyleUrl ?? baseMap.styleUrl) : baseMap.styleUrl;
}
