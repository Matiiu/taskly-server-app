import type { AuditEntity } from 'generated/prisma/client';

/** Logs whose `entityId` is a task: its own changes and who was assigned or unassigned. */
export const TASK_HISTORY_ENTITIES: AuditEntity[] = ['Task', 'TaskAssignee'];
