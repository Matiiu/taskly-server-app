import type { MemberWithRelations } from '@/workspace-members/workspace-members.repository';
import { buildWorkspaceRoleType } from '@/common/testing/workspace-roles/factories/workspace-roles.factory';

export const buildMember = (overrides: Partial<MemberWithRelations> = {}): MemberWithRelations => ({
  joinedAt: new Date('2024-01-01'),
  role: buildWorkspaceRoleType(),
  user: {
    id: 'user-id-2',
    code: '@janesmith',
    name: 'Jane',
    firstSurname: 'Smith',
    secondSurname: null,
  },
  ...overrides,
});
