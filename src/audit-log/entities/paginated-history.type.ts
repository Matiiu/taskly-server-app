import { Field, ObjectType } from '@nestjs/graphql';

import { HistoryEntryType } from '@/audit-log/entities/history-entry.type';
import { PaginationMetaType } from '@/common/entities/pagination-meta.type';

@ObjectType()
export class PaginatedHistoryType {
  @Field(() => [HistoryEntryType])
  entries: HistoryEntryType[];

  @Field(() => PaginationMetaType)
  meta: PaginationMetaType;
}
