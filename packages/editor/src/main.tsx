// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

// Entry point: starts React inside the #root element of index.html.

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import './ui/map/maplibre-worker';

import { App } from './app';

const rootElement = document.getElementById('root');
if (rootElement === null) {
  // A programming error, not an expected failure: index.html always has #root.
  throw new Error('Missing #root element in index.html');
}

createRoot(rootElement).render(
  // StrictMode runs extra checks during development to reveal common bugs.
  <StrictMode>
    <App />
  </StrictMode>,
);
