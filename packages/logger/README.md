# @giste/logger

A small logger with levels, over the browser console.

This is a **reusable package** (AGENTS.md §4.3): it contains nothing specific to Roadbook Maker, and depends on no app package. The app decides the prefix and which levels to write.

## Public API

| Export                                                | Description                                                                                                                                                                  |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Logger`                                              | The interface that code logs through: `debug`, `info`, `warn` and `error`, each with a message and optional details (an error, an object…).                                  |
| `LogLevel`                                            | `'debug' \| 'info' \| 'warn' \| 'error'`, from least to most important.                                                                                                      |
| `createConsoleLogger({ prefix, minLevel, console? })` | A `Logger` that writes `[prefix] message` and the details to the console method of the same level, and drops messages below `minLevel`. `console` defaults to the browser's. |
| `ConsoleLike`, `ConsoleLoggerOptions`                 | The types of the console and of the options.                                                                                                                                 |

From `@giste/logger/testing`:

| Export       | Description                                                                       |
| ------------ | --------------------------------------------------------------------------------- |
| `FakeLogger` | A `Logger` that writes nothing and records every message in `entries`, for tests. |
| `LogEntry`   | A recorded message: `level`, `message` and `details`.                             |

## Usage

```ts
import { createConsoleLogger, type Logger } from '@giste/logger';

const logger: Logger = createConsoleLogger({ prefix: 'my-app', minLevel: 'info' });
logger.warn('Style could not be loaded', error);
// console.warn('[my-app] Style could not be loaded', error)
```

## Design decisions

- **Code depends on the `Logger` interface**, never on the console logger, so tests pass a `FakeLogger` and nothing is printed.
- **Each level uses the console method of the same name**, so the browser's developer tools show and filter messages by level.
- **Details are passed through, not formatted**, so the console shows errors with their stack trace and objects that can be expanded.
- **No policy here:** which level to use (for example everything in development, warnings and errors in production) is decided by each app.
- **Test helpers have their own entry point** (`/testing`), so they never end up in an app's production bundle.
- No library: a thin layer over `console` is all that is needed.

## Testing

Tests run in Node. The console logger is tested with a recording console passed through the `console` option, so nothing is printed.

```sh
pnpm --filter @giste/logger test
```
