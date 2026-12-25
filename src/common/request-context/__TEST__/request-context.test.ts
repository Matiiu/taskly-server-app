import { setImmediate } from 'node:timers/promises';
import type { Request, Response } from 'express';

import { getRequestInfo, requestContextMiddleware } from '@/common/request-context/request-context';

const buildRequest = (ip?: string, userAgent?: string) =>
  ({
    ip,
    get: (header: string) => (header === 'user-agent' ? userAgent : undefined),
  }) as unknown as Request;

/** Runs `handler` as the rest of a request that goes through the middleware. */
const runInRequest = <T>(req: Request, handler: () => T): T => {
  const next = jest.fn(handler);
  requestContextMiddleware(req, {} as Response, next);
  return next.mock.results[0].value as T;
};

describe('request-context', () => {
  it('returns nulls outside a request', () => {
    expect(getRequestInfo()).toEqual({ ipAddress: null, userAgent: null });
  });

  it('returns the IP and user agent of the request', () => {
    expect(runInRequest(buildRequest('203.0.113.7', 'Taskly/1.0'), getRequestInfo)).toEqual({
      ipAddress: '203.0.113.7',
      userAgent: 'Taskly/1.0',
    });
  });

  it('returns nulls when the request has neither', () => {
    expect(runInRequest(buildRequest(), getRequestInfo)).toEqual({
      ipAddress: null,
      userAgent: null,
    });
  });

  it('limits the user agent to 512 characters', () => {
    const { userAgent } = runInRequest(buildRequest('::1', 'x'.repeat(600)), getRequestInfo);

    expect(userAgent).toBe('x'.repeat(512));
  });

  it('does not mix requests that run at the same time', async () => {
    const readLater = async () => {
      await setImmediate();
      return getRequestInfo().ipAddress;
    };

    const ips = await Promise.all([
      runInRequest(buildRequest('10.0.0.1'), readLater),
      runInRequest(buildRequest('10.0.0.2'), readLater),
    ]);

    expect(ips).toEqual(['10.0.0.1', '10.0.0.2']);
  });
});
