import type { PublicUserType } from '@/users/entities/public-user.type';
import type {
  AuditLog,
  User,
  Task,
  Status,
  Category,
  Comment,
  TaskRole,
  Workspace,
  WorkspaceRole,
} from 'generated/prisma/client';

/*
 * Snapshots only have fields that can change, plus what is needed to understand them (the task of
 * a comment). The record itself is already identified by `entityId`.
 * Everything about workspaces and tasks may be read by other people, so it never has contact
 * or identity data. That only appears in the logs of the user's own account.
 */

export type UserSnapshot = Pick<
  User,
  | 'name'
  | 'firstSurname'
  | 'secondSurname'
  | 'documentType'
  | 'documentNumber'
  | 'code'
  | 'email'
  | 'phoneNumber'
  | 'phoneCountryCode'
>;

export type TaskSnapshot = Pick<Task, 'title' | 'description' | 'dueDate'>;
type TaskStatusSnapshot = { status: Pick<Status, 'id' | 'name'> | null };
type TaskCategorySnapshot = { category: Pick<Category, 'id' | 'name'> | null };

type TaskAssigneeSnapshot = {
  task: Pick<Task, 'id' | 'title'>;
  assignee: PublicUserType;
  role: Pick<TaskRole, 'id' | 'name'>;
};

export type WorkspaceSnapshot = Pick<Workspace, 'name' | 'taskPrefix' | 'description'>;

export type TaskRoleSnapshot = Pick<TaskRole, 'name' | 'description' | 'permissions'>;

export type WorkspaceRoleSnapshot = Pick<WorkspaceRole, 'name' | 'description' | 'permissions'>;

type WorkspaceMemberSnapshot = {
  workspace: Pick<Workspace, 'id' | 'name'>;
  member: PublicUserType;
  role: Pick<WorkspaceRole, 'id' | 'name'>;
};
type WorkspaceMemberRemovedSnapshot = WorkspaceMemberSnapshot & {
  /** Tasks of the workspace the member was unassigned from. */
  unassignedTaskIds: Task['id'][];
};

type StatusSnapshot = Pick<Status, 'name' | 'color'>;

type CategorySnapshot = Pick<Category, 'name' | 'color'>;

export type CommentSnapshot = Pick<Comment, 'content' | 'taskId'>;

type ActiveSnapshot = { active: boolean };

export type AuditChangeMap = {
  // Login actions — no field changes, so the description says it all
  LOGIN_USER: { before: null; after: null };
  LOGOUT_USER: { before: null; after: null };
  REQUEST_PASSWORD_RESET: { before: null; after: null };
  RESET_PASSWORD: { before: null; after: null };
  CHANGE_PASSWORD: { before: null; after: null };

  // User actions — full snapshot
  REGISTER_USER: { before: null; after: UserSnapshot };
  INACTIVATE_USER: { before: UserSnapshot; after: null };
  REACTIVATE_USER: { before: null; after: UserSnapshot };
  RELEASE_USER: { before: UserSnapshot; after: null };

  // User Update — before & after
  UPDATE_USER: { before: UserSnapshot; after: UserSnapshot };

  // Task actions - full snapshot
  CREATE_TASK: { before: null; after: TaskSnapshot };
  INACTIVATE_TASK: { before: TaskSnapshot; after: null };
  UPDATE_TASK: { before: TaskSnapshot; after: TaskSnapshot };
  UPDATE_TASK_STATUS: { before: TaskStatusSnapshot; after: TaskStatusSnapshot };
  UPDATE_TASK_CATEGORY: { before: TaskCategorySnapshot; after: TaskCategorySnapshot };

  // Comment actions
  CREATE_COMMENT: { before: null; after: CommentSnapshot };
  UPDATE_COMMENT: { before: CommentSnapshot; after: CommentSnapshot };
  INACTIVATE_COMMENT: { before: CommentSnapshot; after: null };

  // Task assignee actions
  ASSIGN_TASK: { before: null; after: TaskAssigneeSnapshot };
  UNASSIGN_TASK: { before: TaskAssigneeSnapshot; after: null };

  // Status actions
  UPDATE_COLOR_STATUS: { before: StatusSnapshot; after: StatusSnapshot };
  DELETE_STATUS: { before: StatusSnapshot; after: null };

  // Category actions
  UPDATE_COLOR_CATEGORY: { before: CategorySnapshot; after: CategorySnapshot };
  DELETE_CATEGORY: { before: CategorySnapshot; after: null };

  // Workspace actions
  CREATE_WORKSPACE: { before: null; after: WorkspaceSnapshot };
  UPDATE_WORKSPACE: { before: WorkspaceSnapshot; after: WorkspaceSnapshot };
  INACTIVATE_WORKSPACE: { before: WorkspaceSnapshot; after: null };

  // Workspace member actions
  ADD_WORKSPACE_MEMBER: { before: null; after: WorkspaceMemberSnapshot };
  REMOVE_WORKSPACE_MEMBER: { before: WorkspaceMemberRemovedSnapshot; after: null };

  // Workspace role actions
  CREATE_WORKSPACE_ROLE: { before: null; after: WorkspaceRoleSnapshot };
  UPDATE_WORKSPACE_ROLE: { before: WorkspaceRoleSnapshot; after: WorkspaceRoleSnapshot };
  DELETE_WORKSPACE_ROLE: { before: WorkspaceRoleSnapshot; after: null };

  // Task role actions
  CREATE_TASK_ROLE: { before: null; after: TaskRoleSnapshot };
  UPDATE_TASK_ROLE: { before: TaskRoleSnapshot; after: TaskRoleSnapshot };
  DELETE_TASK_ROLE: { before: TaskRoleSnapshot; after: null };

  // Admin actions — never shown in the histories of the users
  ADMIN_ACTIVATE_WORKSPACE: { before: ActiveSnapshot; after: ActiveSnapshot };
  ADMIN_DEACTIVATE_WORKSPACE: { before: ActiveSnapshot; after: ActiveSnapshot };
  ADMIN_ACTIVATE_TASK: { before: ActiveSnapshot; after: ActiveSnapshot };
  ADMIN_DEACTIVATE_TASK: { before: ActiveSnapshot; after: ActiveSnapshot };
  ADMIN_ACTIVATE_USER: { before: ActiveSnapshot; after: ActiveSnapshot };
  ADMIN_DEACTIVATE_USER: { before: ActiveSnapshot; after: ActiveSnapshot };
};

/** Actions on a user's account: the only ones that don't belong to a workspace. */
type AccountAction =
  | 'LOGIN_USER'
  | 'LOGOUT_USER'
  | 'REQUEST_PASSWORD_RESET'
  | 'RESET_PASSWORD'
  | 'CHANGE_PASSWORD'
  | 'REGISTER_USER'
  | 'INACTIVATE_USER'
  | 'REACTIVATE_USER'
  | 'RELEASE_USER'
  | 'UPDATE_USER'
  | 'ADMIN_ACTIVATE_USER'
  | 'ADMIN_DEACTIVATE_USER';

export type EmitAuditLogInput<A extends keyof AuditChangeMap> = {
  userId: AuditLog['userId'];
  action: A;
  entityId: AuditLog['entityId'];
  entity: AuditLog['entity'];
  /** What happened, in words. Never put contact or identity data in it. */
  description: AuditLog['description'];
  before?: AuditChangeMap[A]['before'];
  after?: AuditChangeMap[A]['after'];
} & (A extends AccountAction ? { workspaceId?: null } : { workspaceId: Workspace['id'] });
