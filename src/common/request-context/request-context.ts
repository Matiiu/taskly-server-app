import { AsyncLocalStorage } from 'node:async_hooks';
import type { NextFunction, Request, Response } from 'express';

import type { AuditLog } from 'generated/prisma/client';

/** The client controls this header, so its length is limited before it reaches the database. */
const USER_AGENT_MAX_LENGTH = 512;

type RequestInfo = Pick<AuditLog, 'ipAddress' | 'userAgent'>;

const storage = new AsyncLocalStorage<RequestInfo>();

/** Remembers who sent the request, so any code that runs because of it can ask for it. */
export function requestContextMiddleware(req: Request, _res: Response, next: NextFunction): void {
  const info: RequestInfo = {
    ipAddress: req.ip ?? null,
    userAgent: req.get('user-agent')?.slice(0, USER_AGENT_MAX_LENGTH) ?? null,
  };
  storage.run(info, next);
}

/** Both are null outside a request (scripts, scheduled jobs, tests). */
export function getRequestInfo(): RequestInfo {
  return storage.getStore() ?? { ipAddress: null, userAgent: null };
}
