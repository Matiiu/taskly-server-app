import type { Policy } from '@/authorization/types/policy.type';

// Workspace roles belong to a workspace, so both policies are scoped on the `workspaceId` argument.
export const WORKSPACE_ROLE_POLICIES = {
  // Owner or any member: members need the roles to invite people
  'workspaceRole.view': {
    scope: 'workspace',
    owner: 'workspaceOwner',
    anyMember: true,
    arg: 'workspaceId',
  },
  // Owner or members whose workspace role has ROLE_MANAGE
  'workspaceRole.manage': {
    scope: 'workspace',
    workspace: ['ROLE_MANAGE'],
    owner: 'workspaceOwner',
    arg: 'workspaceId',
  },
} satisfies Record<string, Policy>;
