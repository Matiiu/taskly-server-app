import { Field, ObjectType } from '@nestjs/graphql';

import { AuditLogType } from '@/audit-log/entities/audit-log.type';
import { PaginationMetaType } from '@/common/entities/pagination-meta.type';

@ObjectType()
export class PaginatedAuditLogsType {
  @Field(() => [AuditLogType])
  auditLogs: AuditLogType[];

  @Field(() => PaginationMetaType)
  meta: PaginationMetaType;
}
