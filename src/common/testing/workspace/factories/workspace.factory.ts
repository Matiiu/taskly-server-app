import type { WorkspaceWithMembership } from '@/workspace/workspace.repository';

export const buildWorkspace = (
  overrides: Partial<WorkspaceWithMembership> = {},
): WorkspaceWithMembership => ({
  id: 'workspace-id-1',
  name: 'My workspace',
  code: 'ABC123',
  taskPrefix: 'TASK',
  lastTaskSequence: 0,
  description: null,
  isDefault: true,
  active: true,
  recoveryDate: null,
  releasedAt: null,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
  ownerId: 'user-id-1',
  members: [],
  ...overrides,
});
