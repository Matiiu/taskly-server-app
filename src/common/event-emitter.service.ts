import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { getRequestInfo } from '@/common/request-context/request-context';
import { pickChanges } from '@/common/utils/changes.util';
import type { AuditChangeMap, EmitAuditLogInput } from '@/common/types/audit-payload.types';

import { EVENTS } from '@/common/constants/events.constants';

@Injectable()
export class AppEventEmitterService {
  constructor(private readonly eventEmitter: EventEmitter2) {}

  emit<T>(event: EVENTS, payload: T): void {
    this.eventEmitter.emit(event, payload);
  }

  /**
   * Pass whole snapshots: when there are both `before` and `after`, only the fields that changed
   * are stored, and nothing is logged if none did. The IP and user agent of the request are added.
   */
  emitAuditLog<A extends keyof AuditChangeMap>(input: EmitAuditLogInput<A>): void {
    // Read here and not in the listener, which runs in the background
    const log = { ...input, ...getRequestInfo() };

    if (!input.before || !input.after) {
      this.emit(EVENTS.AUDIT_LOG, log);
      return;
    }

    const changes = pickChanges<object>(input.before, input.after);
    if (Object.keys(changes.after).length === 0) return;

    this.emit(EVENTS.AUDIT_LOG, { ...log, ...changes });
  }
}
