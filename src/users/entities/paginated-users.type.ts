import { Field, ObjectType } from '@nestjs/graphql';

import { PaginationMetaType } from '@/common/entities/pagination-meta.type';
import { PublicUserType } from '@/users/entities/public-user.type';

@ObjectType()
export class PaginatedUsersType {
  @Field(() => [PublicUserType])
  users: PublicUserType[];

  @Field(() => PaginationMetaType)
  meta: PaginationMetaType;
}
