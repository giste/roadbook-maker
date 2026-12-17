// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * A fake of the parts of `maplibre-gl` that the editor uses.
 *
 * jsdom has no WebGL, so the real MapLibre cannot run in tests. `test-setup.ts` replaces
 * `maplibre-gl` with this module in every test file. Tests check what our code asked
 * MapLibre to do: the options a map was created with, its controls, its markers, and
 * their removal.
 */

import type {
  AddLayerObject,
  ControlPosition,
  EaseToOptions,
  FitBoundsOptions,
  IControl,
  LngLatBoundsLike,
  LngLatLike,
  MapOptions,
  MarkerOptions,
} from 'maplibre-gl';

/** Fake `GeoJSONSource`: it keeps the last data it was given. */
export class FakeGeoJSONSource {
  constructor(public data: unknown) {}

  setData(data: unknown): this {
    this.data = data;
    return this;
  }
}

/** Fake `MapLibreMap`. Every instance is recorded in {@link FakeMapLibreMap.instances}. */
export class FakeMapLibreMap {
  /** The maps created since the last {@link FakeMapLibreMap.reset}, oldest first. */
  static instances: FakeMapLibreMap[] = [];

  /** Forgets the recorded maps. Called after each test. */
  static reset(): void {
    FakeMapLibreMap.instances = [];
    FakeMarker.instances = [];
  }

  readonly controls: { control: IControl; position: ControlPosition | undefined }[] = [];
  /** The GeoJSON sources added, by id. */
  readonly sources = new Map<string, FakeGeoJSONSource>();
  /** The layers added, in order (the last is drawn on top). */
  readonly layers: AddLayerObject[] = [];
  removed = false;
  /** The element {@link FakeMapLibreMap.getCanvas} returns, whose cursor tests check. */
  readonly canvas = document.createElement('canvas');
  /** The zoom {@link FakeMapLibreMap.getZoom} returns. Tests set it. */
  zoom = 0;
  /**
   * The features drawn on the map, for {@link FakeMapLibreMap.queryRenderedFeatures}. Tests
   * set them, as if MapLibre had drawn them under the queried area.
   */
  renderedFeatures: { layer: { id: string }; properties: Record<string, unknown> }[] = [];
  /** Every style given to {@link FakeMapLibreMap.setStyle}, oldest first. */
  readonly styles: { style: unknown; options: unknown }[] = [];
  /** Every {@link FakeMapLibreMap.fitBounds} call, oldest first. */
  readonly fittedBounds: { bounds: LngLatBoundsLike; options: FitBoundsOptions | undefined }[] = [];
  /** Every {@link FakeMapLibreMap.easeTo} call's options, oldest first. */
  readonly easedTo: EaseToOptions[] = [];
  private readonly listeners: Record<string, ((event: unknown) => void)[]> = {};

  constructor(readonly options: MapOptions) {
    FakeMapLibreMap.instances.push(this);
  }

  addControl(control: IControl, position?: ControlPosition): this {
    this.controls.push({ control, position });
    return this;
  }

  on(type: string, listener: (event: unknown) => void): this {
    (this.listeners[type] ??= []).push(listener);
    return this;
  }

  off(type: string, listener: (event: unknown) => void): this {
    this.listeners[type] = (this.listeners[type] ?? []).filter((other) => other !== listener);
    return this;
  }

  addSource(id: string, source: { data: unknown }): this {
    this.sources.set(id, new FakeGeoJSONSource(source.data));
    return this;
  }

  getSource(id: string): FakeGeoJSONSource | undefined {
    return this.sources.get(id);
  }

  addLayer(layer: AddLayerObject): this {
    this.layers.push(layer);
    return this;
  }

  getLayer(id: string): AddLayerObject | undefined {
    return this.layers.find((layer) => layer.id === id);
  }

  /**
   * Starts drawing the map with another style. As in MapLibre, the sources and layers added
   * to the old style are gone. The new style has loaded when the test calls
   * {@link FakeMapLibreMap.loadStyle}.
   */
  setStyle(style: unknown, options?: unknown): this {
    this.styles.push({ style, options });
    this.sources.clear();
    this.layers.length = 0;
    return this;
  }

  /** Test helper: fires `style.load`, as when the style given to `setStyle` has loaded. */
  loadStyle(): void {
    this.fire('style.load', {});
  }

  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  getZoom(): number {
    return this.zoom;
  }

  fitBounds(bounds: LngLatBoundsLike, options?: FitBoundsOptions): this {
    this.fittedBounds.push({ bounds, options });
    return this;
  }

  easeTo(options: EaseToOptions): this {
    this.easedTo.push(options);
    return this;
  }

  /** The {@link FakeMapLibreMap.renderedFeatures} of the given layers; the area is ignored. */
  queryRenderedFeatures(
    _geometry: unknown,
    options: { layers: string[] },
  ): { layer: { id: string }; properties: Record<string, unknown> }[] {
    return this.renderedFeatures.filter((feature) => options.layers.includes(feature.layer.id));
  }

  /** Test helper: calls the listeners of `type` as MapLibre would, with `event`. */
  fire(type: string, event: unknown): void {
    for (const listener of this.listeners[type] ?? []) listener(event);
  }

  remove(): void {
    this.removed = true;
  }
}

/** Fake `Marker`. Every instance is recorded in {@link FakeMarker.instances}. */
export class FakeMarker {
  /** The markers created since the last {@link FakeMapLibreMap.reset}, oldest first. */
  static instances: FakeMarker[] = [];

  /** The markers that are on a map and were not removed. */
  static placed(): FakeMarker[] {
    return FakeMarker.instances.filter((marker) => marker.map !== null && !marker.removed);
  }

  lngLat: LngLatLike | null = null;
  map: FakeMapLibreMap | null = null;
  removed = false;
  private dropped: unknown = null;
  private readonly listeners: Record<string, (() => void)[]> = {};

  constructor(readonly options: MarkerOptions = {}) {
    FakeMarker.instances.push(this);
    // MapLibre gives every marker element this class.
    options.element?.classList.add('maplibregl-marker');
  }

  on(type: string, listener: () => void): this {
    (this.listeners[type] ??= []).push(listener);
    return this;
  }

  /** The position given to the last {@link FakeMarker.drop}, as MapLibre's `LngLat`. */
  getLngLat(): unknown {
    return this.dropped;
  }

  /**
   * Test helper: drops the marker as if the user had dragged it to `lngLat`, a fake
   * MapLibre `LngLat` (it needs `wrap()`), and fires `dragend`.
   */
  drop(lngLat: unknown): void {
    this.dropped = lngLat;
    for (const listener of this.listeners['dragend'] ?? []) listener();
  }

  /** Test helper: fires `click`, as when the user clicks the marker without dragging it. */
  click(): void {
    for (const listener of this.listeners['click'] ?? []) listener();
  }

  setLngLat(lngLat: LngLatLike): this {
    this.lngLat = lngLat;
    return this;
  }

  addTo(map: FakeMapLibreMap): this {
    this.map = map;
    return this;
  }

  remove(): this {
    this.removed = true;
    return this;
  }
}

/** Fake `NavigationControl`: a control that draws an empty element. */
export class FakeNavigationControl implements IControl {
  onAdd(): HTMLElement {
    return document.createElement('div');
  }

  onRemove(): void {
    // Nothing to clean up.
  }
}

/** The module that replaces `maplibre-gl` in tests. */
export const fakeMaplibreModule = {
  MapLibreMap: FakeMapLibreMap,
  Marker: FakeMarker,
  NavigationControl: FakeNavigationControl,
};
