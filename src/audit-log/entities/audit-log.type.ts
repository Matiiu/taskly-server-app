import { Field, ID, ObjectType } from '@nestjs/graphql';

import { HistoryEntryType } from '@/audit-log/entities/history-entry.type';
import type { AuditLog } from 'generated/prisma/client';

/** The whole log, only for admins: the IP address and user agent are personal data. */
@ObjectType()
export class AuditLogType extends HistoryEntryType {
  @Field(() => ID, { nullable: true })
  workspaceId: AuditLog['workspaceId'];

  @Field(() => String, { nullable: true })
  ipAddress: AuditLog['ipAddress'];

  @Field(() => String, { nullable: true })
  userAgent: AuditLog['userAgent'];
}
