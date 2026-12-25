import type { AuditEntity } from 'generated/prisma/client';

export const ONLY_ADMINS_AUDIT_LOGS_MESSAGE = 'Only admins can see all the audit logs';

/** Logs whose `entityId` is a task: its own changes and who was assigned or unassigned. */
export const TASK_HISTORY_ENTITIES: AuditEntity[] = ['Task', 'TaskAssignee'];
