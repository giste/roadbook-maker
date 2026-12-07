// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

/**
 * The outcome of an operation that can fail in an expected way, such as parsing a file
 * or calling a routing service.
 *
 * Expected failures are returned as values instead of thrown, so the compiler makes
 * every caller handle them (AGENTS.md §6). Check `ok` to know which case it is:
 *
 * ```ts
 * const result = parseRoadbook(text);
 * if (result.ok) {
 *   show(result.value); // here TypeScript knows `value` exists
 * } else {
 *   report(result.error); // and here, `error`
 * }
 * ```
 *
 * @typeParam T - The type of the value on success.
 * @typeParam E - The type of the error on failure, usually a union of `{ kind: … }` objects.
 */
export type Result<T, E> = Ok<T> | Err<E>;

/** The success case of a {@link Result}. */
export interface Ok<T> {
  /** Always `true`: the operation succeeded. */
  readonly ok: true;
  /** The value the operation produced. */
  readonly value: T;
}

/** The failure case of a {@link Result}. */
export interface Err<E> {
  /** Always `false`: the operation failed. */
  readonly ok: false;
  /** Why the operation failed. */
  readonly error: E;
}

/**
 * Creates a successful {@link Result}.
 *
 * @param value - The value the operation produced.
 * @returns A result whose `ok` is `true` and that holds `value`.
 */
export function ok<T>(value: T): Ok<T> {
  return { ok: true, value };
}

/**
 * Creates a failed {@link Result}.
 *
 * @param error - Why the operation failed.
 * @returns A result whose `ok` is `false` and that holds `error`.
 */
export function err<E>(error: E): Err<E> {
  return { ok: false, error };
}
