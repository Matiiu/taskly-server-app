import { Field, ObjectType } from '@nestjs/graphql';

import { AdminUserType } from '@/admin/entities/admin-user.type';
import { PaginationMetaType } from '@/common/entities/pagination-meta.type';

@ObjectType()
export class PaginatedAdminUsersType {
  @Field(() => [AdminUserType])
  users: AdminUserType[];

  @Field(() => PaginationMetaType)
  meta: PaginationMetaType;
}
