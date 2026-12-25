import type { Policy } from '@/authorization/types/policy.type';
import { TASK_POLICIES } from '@/authorization/policies/task.policies';
import { STATUS_POLICIES } from '@/authorization/policies/status.policies';
import { CATEGORY_POLICIES } from '@/authorization/policies/category.policies';
import { TASK_ROLE_POLICIES } from '@/authorization/policies/task-role.policies';
import { WORKSPACE_POLICIES } from '@/authorization/policies/workspace.policies';
import { WORKSPACE_ROLE_POLICIES } from '@/authorization/policies/workspace-role.policies';
import { WORKSPACE_MEMBER_POLICIES } from '@/authorization/policies/workspace-member.policies';

/** Every policy @Can() accepts. Add each feature's policy map here. */
export const POLICIES = {
  ...TASK_POLICIES,
  ...STATUS_POLICIES,
  ...CATEGORY_POLICIES,
  ...TASK_ROLE_POLICIES,
  ...WORKSPACE_POLICIES,
  ...WORKSPACE_ROLE_POLICIES,
  ...WORKSPACE_MEMBER_POLICIES,
} satisfies Record<string, Policy>;

export type PolicyAction = keyof typeof POLICIES;
