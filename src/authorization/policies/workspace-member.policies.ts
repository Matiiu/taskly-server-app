import type { Policy } from '@/authorization/types/policy.type';

export const WORKSPACE_MEMBER_POLICIES = {
  // Owner or any member: everyone can see who they share the workspace with
  'workspaceMember.view': {
    scope: 'workspace',
    owner: 'workspaceOwner',
    anyMember: true,
    arg: 'workspaceId',
  },
  // Owner or members whose workspace role has MEMBER_INVITE
  'workspaceMember.add': {
    scope: 'workspace',
    workspace: ['MEMBER_INVITE'],
    owner: 'workspaceOwner',
    arg: 'workspaceId',
  },
  // Owner or members whose workspace role has MEMBER_REMOVE
  'workspaceMember.remove': {
    scope: 'workspace',
    workspace: ['MEMBER_REMOVE'],
    owner: 'workspaceOwner',
    arg: 'workspaceId',
  },
  // Any member, whatever their role: people are added without agreeing, so they can always leave.
  // Not the owner: a workspace can't be left without one.
  'workspaceMember.leave': {
    scope: 'workspace',
    owner: 'none',
    anyMember: true,
    arg: 'workspaceId',
  },
} satisfies Record<string, Policy>;
