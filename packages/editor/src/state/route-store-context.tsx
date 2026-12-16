// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { createContext, type ReactNode } from 'react';
import { type StoreApi, useStore } from 'zustand';

import type { RouteState } from './route-store';
import { useRequiredContext } from './use-required-context';

/** The route store given to every component below a {@link RouteStoreProvider}. */
const RouteStoreContext = createContext<StoreApi<RouteState> | null>(null);

/** Props of {@link RouteStoreProvider}. */
export interface RouteStoreProviderProps {
  /**
   * The store that components below read with {@link useRouteStore}. The app creates it in
   * `src/main.tsx`; each test creates its own, so tests never share a route.
   */
  readonly store: StoreApi<RouteState>;
  readonly children: ReactNode;
}

/** Gives a route store to every component inside it. */
export function RouteStoreProvider({ store, children }: RouteStoreProviderProps) {
  return <RouteStoreContext value={store}>{children}</RouteStoreContext>;
}

/**
 * Reads a part of the route store of the nearest {@link RouteStoreProvider}, for example
 * `useRouteStore((state) => state.route)`. The component renders again only when that part
 * changes. The actions never change, so selecting one never causes a render.
 *
 * @param selector - Picks the part of the state the component needs.
 * @throws Error if there is no `RouteStoreProvider` above: a programming error.
 */
export function useRouteStore<T>(selector: (state: RouteState) => T): T {
  const store = useRequiredContext(RouteStoreContext, 'useRouteStore', 'RouteStoreProvider');
  return useStore(store, selector);
}
