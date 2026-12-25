import type { WorkspaceType } from '@/workspace/entities/workspace.type';

/** Success messages returned by the workspace mutations. */
export const WORKSPACE_MESSAGES = {
  CREATED: ({ name }: Pick<WorkspaceType, 'name'>) => `Workspace ${name} created successfully`,
  UPDATED: ({ name }: Pick<WorkspaceType, 'name'>) => `Workspace ${name} updated successfully`,
  REMOVED: ({ name }: Pick<WorkspaceType, 'name'>) => `Workspace ${name} removed successfully`,
} as const;
