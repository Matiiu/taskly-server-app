import { AuditAction, type AuditEntity } from 'generated/prisma/enums';

/** Logs whose `entityId` is a task: its own changes and who was assigned or unassigned. */
export const TASK_HISTORY_ENTITIES: AuditEntity[] = ['Task', 'TaskAssignee'];

/** What platform admins did. Taken from the prefix, so a new ADMIN_* action is hidden too. */
export const ADMIN_ACTIONS: AuditAction[] = Object.values(AuditAction).filter((action) =>
  action.startsWith('ADMIN_'),
);
