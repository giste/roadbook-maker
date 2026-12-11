// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { err, geoPoint, serializeRoute } from '@roadbook-maker/core';
import { describe, expect, it, vi } from 'vitest';

import { createRouteStore } from '../../state/route-store';
import { FakeRoadbookFiles } from '../../test/fake-roadbook-files';
import { renderWithProviders } from '../../test/render';
import { RoadbookFileActions, ROADBOOK_FILE_NAME } from './roadbook-file-actions';

/** A route store with a control point at each `[lon, lat]`, with UUIDs. */
function storeWith(...positions: [number, number][]) {
  const store = createRouteStore({ newId: () => crypto.randomUUID() });
  for (const [lon, lat] of positions) {
    const point = geoPoint({ lon, lat });
    if (!point.ok) throw new Error('Invalid test point');
    store.getState().addControlPoint(point.value);
  }
  return store;
}

function renderActions(options: Parameters<typeof renderWithProviders>[1] = {}) {
  const onOpened = vi.fn();
  const onOpenFailed = vi.fn();
  const result = renderWithProviders(
    <RoadbookFileActions onOpened={onOpened} onOpenFailed={onOpenFailed} />,
    options,
  );
  return { ...result, onOpened, onOpenFailed };
}

/** Picks a file with this text in the hidden file input of the Open button. */
function pickFile(text: string) {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (input === null) throw new Error('No file input');
  const file = new File([text], 'roadbook.json', { type: 'application/json' });
  act(() => {
    fireEvent.change(input, { target: { files: [file] } });
  });
}

describe('RoadbookFileActions', () => {
  it('saves the route as a roadbook file', () => {
    const routeStore = storeWith([-3.7, 40.4], [-3.6, 40.5]);
    const { roadbookFiles } = renderActions({ routeStore });

    fireEvent.click(screen.getByRole('button', { name: 'Save roadbook' }));

    expect(roadbookFiles.saved).toEqual([
      { fileName: ROADBOOK_FILE_NAME, text: serializeRoute(routeStore.getState().route) },
    ]);
  });

  it('cannot save while there is no route, and says why', async () => {
    const { roadbookFiles } = renderActions();
    const save = screen.getByRole('button', { name: 'Save roadbook' });

    fireEvent.click(save);

    expect(roadbookFiles.saved).toEqual([]);
    expect(save).toHaveAttribute('aria-disabled', 'true');
    fireEvent.focus(save);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Draw a route before saving it');
  });

  it('opens a roadbook file at once when no route is drawn', async () => {
    const saved = storeWith([-3.7, 40.4], [-3.6, 40.5]).getState().route;
    const { routeStore, onOpened, onOpenFailed, logger } = renderActions();

    pickFile(serializeRoute(saved));

    await waitFor(() => {
      expect(onOpened).toHaveBeenCalledOnce();
    });
    expect(routeStore.getState().route).toEqual(saved);
    expect(onOpened).toHaveBeenCalledWith(routeStore.getState().route);
    expect(onOpenFailed).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(logger.entries).toContainEqual({
      level: 'info',
      message: 'Roadbook file opened',
      details: [],
    });
  });

  it('asks before replacing a drawn route, and opens the file once confirmed', async () => {
    const saved = storeWith([-3.7, 40.4], [-3.6, 40.5]).getState().route;
    const routeStore = storeWith([1, 2]);
    const { onOpened } = renderActions({ routeStore });

    pickFile(serializeRoute(saved));
    const dialog = await screen.findByRole('dialog', { name: 'Open another roadbook?' });
    expect(onOpened).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Open' }));

    expect(routeStore.getState().route).toEqual(saved);
    expect(onOpened).toHaveBeenCalledOnce();
  });

  it('keeps the drawn route when the user cancels', async () => {
    const routeStore = storeWith([1, 2]);
    const before = routeStore.getState().route;
    const { onOpened, onOpenFailed } = renderActions({ routeStore });

    pickFile(serializeRoute(storeWith([-3.7, 40.4]).getState().route));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(routeStore.getState().route).toBe(before);
    expect(onOpened).not.toHaveBeenCalled();
    expect(onOpenFailed).not.toHaveBeenCalled();
  });

  it('keeps the route and reports why when the file is not a roadbook, once confirmed', async () => {
    const routeStore = storeWith([1, 2]);
    const before = routeStore.getState().route;
    const { onOpened, onOpenFailed, logger } = renderActions({ routeStore });

    pickFile('not a roadbook');
    fireEvent.click(await screen.findByRole('button', { name: 'Open' }));

    expect(onOpenFailed).toHaveBeenCalledWith({ kind: 'invalidJson' });
    expect(routeStore.getState().route).toBe(before);
    expect(onOpened).not.toHaveBeenCalled();
    expect(logger.entries).toContainEqual({
      level: 'warn',
      message: 'Roadbook file could not be opened',
      details: ['invalidJson'],
    });
  });

  it('reports a file that cannot be read, without asking', async () => {
    const roadbookFiles = new FakeRoadbookFiles();
    roadbookFiles.readResult = err({ kind: 'unreadable' });
    const { onOpenFailed } = renderActions({ roadbookFiles, routeStore: storeWith([1, 2]) });

    pickFile('{}');

    await waitFor(() => {
      expect(onOpenFailed).toHaveBeenCalledWith({ kind: 'unreadable' });
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('only offers JSON files', () => {
    renderActions();

    expect(document.querySelector('input[type="file"]')).toHaveAttribute(
      'accept',
      'application/json,.json',
    );
  });
});
