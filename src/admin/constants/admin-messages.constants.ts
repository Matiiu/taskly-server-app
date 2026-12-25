import type { AdminTaskType } from '@/admin/entities/admin-task.type';
import type { AdminUserType } from '@/admin/entities/admin-user.type';
import type { AdminWorkspaceType } from '@/admin/entities/admin-workspace.type';

type UserLabel = Pick<AdminUserType, 'code'>;
type WorkspaceLabel = Pick<AdminWorkspaceType, 'name'>;
type TaskLabel = Pick<AdminTaskType, 'code' | 'title'>;

/** Success messages returned by the admin mutations. */
export const ADMIN_MESSAGES = {
  USER_ACTIVATED: ({ code }: UserLabel) => `User ${code} activated successfully`,
  USER_DEACTIVATED: ({ code }: UserLabel) => `User ${code} deactivated successfully`,
  WORKSPACE_ACTIVATED: ({ name }: WorkspaceLabel) => `Workspace ${name} activated successfully`,
  WORKSPACE_DEACTIVATED: ({ name }: WorkspaceLabel) => `Workspace ${name} deactivated successfully`,
  TASK_ACTIVATED: ({ code, title }: TaskLabel) => `Task ${code} ${title} activated successfully`,
  TASK_DEACTIVATED: ({ code, title }: TaskLabel) =>
    `Task ${code} ${title} deactivated successfully`,
} as const;
