// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Giste

import { describe, expect, it } from 'vitest';

import { mapErrorResponse } from './map-error-response';

describe('mapErrorResponse', () => {
  it('maps 401 (no key) to invalidKey', () => {
    const body = { error: 'Authorization field missing' };
    expect(mapErrorResponse(401, body)).toEqual({ kind: 'invalidKey' });
  });

  it('maps 403 with a wrong key to invalidKey', () => {
    const body = { error: 'Access to this API has been disallowed' };
    expect(mapErrorResponse(403, body)).toEqual({ kind: 'invalidKey' });
  });

  it('maps 403 that mentions the quota to quotaExceeded', () => {
    const body = { error: 'Quota exceeded' };
    expect(mapErrorResponse(403, body)).toEqual({ kind: 'quotaExceeded' });
  });

  it('maps 429 (per-minute limit) to quotaExceeded', () => {
    const body = { error: 'Rate limit exceeded' };
    expect(mapErrorResponse(429, body)).toEqual({ kind: 'quotaExceeded' });
  });

  it.each([2009, 2010])('maps error code %i to noRouteFound', (code) => {
    const body = { error: { code, message: 'Could not find a route' } };
    expect(mapErrorResponse(404, body)).toEqual({ kind: 'noRouteFound' });
  });

  it('maps any other error code to serviceError', () => {
    const body = { error: { code: 2003, message: 'Parameter value exceeds the maximum' } };
    expect(mapErrorResponse(400, body)).toEqual({ kind: 'serviceError' });
  });

  it('maps a server failure to serviceError', () => {
    expect(mapErrorResponse(500, { error: 'Internal error' })).toEqual({ kind: 'serviceError' });
  });

  it.each([null, 'not json', [], { message: 'no error field' }])(
    'maps a body of unknown shape (%j) to serviceError',
    (body) => {
      expect(mapErrorResponse(502, body)).toEqual({ kind: 'serviceError' });
    },
  );
});
