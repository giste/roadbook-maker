// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/** The routing adapters: only the composition root, `src/main.tsx`, imports them. */
const ROUTING_ADAPTERS = ['**/routing/openrouteservice/**', '**/routing/create-routing-service'];

/**
 * Forbids a folder of the editor to import the given folders or files of the editor, so its
 * dependencies point inwards (AGENTS.md §4, dependency rules).
 *
 * @param folder - The folder, inside `packages/editor/src`, whose files are checked.
 * @param forbidden - Import patterns (gitignore style) that the folder must not use.
 */
function editorLayer(folder, forbidden) {
  return {
    files: [`packages/editor/src/${folder}/**/*.{ts,tsx}`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: forbidden,
              message: `${folder} must not import this: dependencies point inwards (AGENTS.md §4).`,
            },
          ],
        },
      ],
    },
  };
}

export default defineConfig(
  // Generated files are never linted.
  globalIgnores(['**/dist/', '**/coverage/']),

  // ESLint's recommended rules for JavaScript.
  js.configs.recommended,

  // typescript-eslint's strictest rule set. "Type-checked" rules use the TypeScript
  // types, so they catch bugs such as a forgotten await or an always-true condition.
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: {
          // Find the tsconfig.json of each file automatically. Files that are in no
          // tsconfig, like the root vitest.config.ts, use the default compiler settings.
          allowDefaultProject: ['vitest.config.ts'],
        },
      },
    },
    rules: {
      // Allow leaving a property out of a copy with rest syntax, such as
      // `const { waypoint, ...rest } = point`: `waypoint` is unused on purpose.
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
    },
  },

  // Plain JavaScript files (like this one) are in no tsconfig, so no type information.
  {
    files: ['**/*.js'],
    extends: [tseslint.configs.disableTypeChecked],
  },

  // The Rules of Hooks and other React checks, and no direct console, for the React packages.
  {
    files: ['packages/editor/**/*.{ts,tsx}', 'packages/tulip-editor/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
    rules: {
      // Log through the Logger of @giste/logger, never with console directly (AGENTS.md §7.3).
      'no-console': 'error',
    },
  },

  // Reusable packages never depend on an app package (AGENTS.md §4.3).
  {
    files: ['packages/logger/**/*.ts', 'packages/theme/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@roadbook-maker/*'],
              message: 'Reusable packages must not depend on app packages.',
            },
          ],
        },
      ],
    },
  },

  // roadbook-core is pure TypeScript: no UI, map, storage or editor code (AGENTS.md §4).
  // Its tsconfig already removes the browser types; this forbids the libraries.
  {
    files: ['packages/roadbook-core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'react',
                'react-*',
                'react/*',
                '@mantine/*',
                'maplibre-gl',
                'konva',
                'zustand',
                'zustand/*',
                'idb',
                'dexie',
                '@roadbook-maker/editor',
                '@roadbook-maker/editor/*',
                '@roadbook-maker/tulip-editor',
                '@roadbook-maker/tulip-editor/*',
              ],
              message: 'roadbook-core must not depend on UI, map, storage or editor code.',
            },
          ],
        },
      ],
    },
  },

  // tulip-editor is a component that only draws a tulip and reports the user's changes
  // (AGENTS.md §4): it knows nothing of the editor app, its state, the map or storage.
  {
    files: ['packages/tulip-editor/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '@roadbook-maker/editor',
                '@roadbook-maker/editor/*',
                'maplibre-gl',
                'zustand',
                'zustand/*',
                'idb',
                'dexie',
              ],
              message: 'tulip-editor must not depend on the editor app, state, map or storage.',
            },
          ],
        },
      ],
    },
  },

  // Only roadbook-core/src/format imports the JSON format, so the domain and the editor never
  // know about the JSON (AGENTS.md §4). This uses typescript-eslint's copy of the rule, a rule
  // of its own: the configs above and below set `no-restricted-imports` for some of these
  // files, and a second setting of the same rule would replace theirs instead of adding to it.
  {
    files: ['packages/**/*.{ts,tsx}'],
    ignores: ['packages/roadbook-core/src/format/**'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@roadbook-maker/format', '@roadbook-maker/format/*'],
              message: 'Only roadbook-core/src/format imports the JSON format (AGENTS.md §4).',
            },
          ],
        },
      ],
    },
  },

  // Inside the editor, dependencies point inwards (AGENTS.md §4): ui → state → application
  // and ports → roadbook-core. infrastructure implements the ports. Only src/main.tsx
  // imports the concrete adapters.
  editorLayer('ui', ['**/infrastructure/**', ...ROUTING_ADAPTERS]),
  editorLayer('state', ['**/ui/**', '**/infrastructure/**', ...ROUTING_ADAPTERS]),
  editorLayer('application', [
    '**/ui/**',
    '**/state/**',
    '**/infrastructure/**',
    ...ROUTING_ADAPTERS,
  ]),
  editorLayer('ports', [
    '**/ui/**',
    '**/state/**',
    '**/application/**',
    '**/infrastructure/**',
    ...ROUTING_ADAPTERS,
  ]),
  editorLayer('infrastructure', ['**/ui/**', '**/state/**', '**/application/**']),
  // i18n gives the UI its messages, so it imports none of the editor's layers.
  editorLayer('i18n', [
    '**/ui/**',
    '**/state/**',
    '**/application/**',
    '**/ports/**',
    '**/infrastructure/**',
    '**/routing/**',
  ]),
  // routing is self-contained, a future package (editor README, Routing): no React, no UI
  // library and no other folder of the editor.
  editorLayer('routing', [
    'react',
    'react-*',
    'react/*',
    '@mantine/*',
    '**/ui/**',
    '**/state/**',
    '**/application/**',
    '**/ports/**',
    '**/infrastructure/**',
    '**/i18n/**',
  ]),
);
