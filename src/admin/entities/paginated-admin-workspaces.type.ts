import { Field, ObjectType } from '@nestjs/graphql';

import { AdminWorkspaceType } from '@/admin/entities/admin-workspace.type';
import { PaginationMetaType } from '@/common/entities/pagination-meta.type';

@ObjectType()
export class PaginatedAdminWorkspacesType {
  @Field(() => [AdminWorkspaceType])
  workspaces: AdminWorkspaceType[];

  @Field(() => PaginationMetaType)
  meta: PaginationMetaType;
}
