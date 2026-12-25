import { Field, ObjectType } from '@nestjs/graphql';

import { PaginationMetaType } from '@/common/entities/pagination-meta.type';
import { WorkspaceMemberType } from '@/workspace-members/entities/workspace-member.type';

@ObjectType()
export class PaginatedWorkspaceMembersType {
  @Field(() => [WorkspaceMemberType])
  members: WorkspaceMemberType[];

  @Field(() => PaginationMetaType)
  meta: PaginationMetaType;
}
