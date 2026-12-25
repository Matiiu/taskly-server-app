import type { Policy } from '@/authorization/types/policy.type';

export const WORKSPACE_POLICIES = {
  // Owner or members whose workspace role has WORKSPACE_UPDATE
  'workspace.update': {
    scope: 'workspace',
    workspace: ['WORKSPACE_UPDATE'],
    owner: 'workspaceOwner',
    arg: 'workspaceId',
  },
  // Only the owner: no workspace role can delete the workspace for everyone
  'workspace.remove': {
    scope: 'workspace',
    owner: 'workspaceOwner',
    arg: 'workspaceId',
  },
} satisfies Record<string, Policy>;
