import type { WorkspaceRole } from 'generated/prisma/client';

export const buildWorkspaceRole = (overrides: Partial<WorkspaceRole> = {}): WorkspaceRole => ({
  id: 'workspace-role-id-1',
  name: 'Lead',
  description: 'Leads the team',
  permissions: ['TASK_CREATE'],
  isSystem: false,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  workspaceId: 'workspace-id-1',
  ...overrides,
});

/** A workspace role as the API returns it: without its workspace. */
export const buildWorkspaceRoleType = (overrides: Partial<WorkspaceRole> = {}) => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { workspaceId: _workspaceId, ...workspaceRole } = buildWorkspaceRole(overrides);
  return workspaceRole;
};
