import { Field, ID, ObjectType } from '@nestjs/graphql';

import { JSONScalar } from '@/common/scalars/json.scalar';
import { PublicUserType } from '@/users/entities/public-user.type';
import type { AuditLog } from 'generated/prisma/client';
import { AuditAction, AuditEntity } from 'generated/prisma/enums';

/** What the people of a workspace may see of an audit log: no IP address or user agent. */
@ObjectType()
export class HistoryEntryType {
  @Field(() => ID)
  id: AuditLog['id'];

  @Field(() => AuditAction)
  action: AuditLog['action'];

  @Field(() => AuditEntity)
  entity: AuditLog['entity'];

  @Field(() => ID)
  entityId: AuditLog['entityId'];

  @Field(() => String)
  description: AuditLog['description'];

  @Field(() => JSONScalar, { nullable: true, description: 'Old values of the changed fields' })
  before: AuditLog['before'];

  @Field(() => JSONScalar, { nullable: true, description: 'New values of the changed fields' })
  after: AuditLog['after'];

  @Field(() => Date)
  createdAt: AuditLog['createdAt'];

  @Field(() => PublicUserType, { nullable: true, description: 'Who did it' })
  user: PublicUserType | null;
}
