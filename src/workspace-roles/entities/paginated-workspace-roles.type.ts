import { Field, ObjectType } from '@nestjs/graphql';

import { PaginationMetaType } from '@/common/entities/pagination-meta.type';
import { WorkspaceRoleType } from '@/workspace-roles/entities/workspace-role.type';

@ObjectType()
export class PaginatedWorkspaceRolesType {
  @Field(() => [WorkspaceRoleType])
  workspaceRoles: WorkspaceRoleType[];

  @Field(() => PaginationMetaType)
  meta: PaginationMetaType;
}
