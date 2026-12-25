import { Field, ObjectType } from '@nestjs/graphql';

import { AdminTaskType } from '@/admin/entities/admin-task.type';
import { PaginationMetaType } from '@/common/entities/pagination-meta.type';

@ObjectType()
export class PaginatedAdminTasksType {
  @Field(() => [AdminTaskType])
  tasks: AdminTaskType[];

  @Field(() => PaginationMetaType)
  meta: PaginationMetaType;
}
