import { Field, ID, ObjectType } from '@nestjs/graphql';

import { WorkspacePermission } from 'generated/prisma/enums';
import type { WorkspaceRole } from 'generated/prisma/client';

@ObjectType()
export class WorkspaceRoleType implements Partial<WorkspaceRole> {
  @Field(() => ID)
  id: WorkspaceRole['id'];

  @Field(() => String)
  name: WorkspaceRole['name'];

  @Field(() => String, { nullable: true })
  description: WorkspaceRole['description'];

  @Field(() => [WorkspacePermission])
  permissions: WorkspaceRole['permissions'];

  @Field(() => Boolean)
  isSystem: WorkspaceRole['isSystem'];

  @Field(() => Date)
  createdAt: WorkspaceRole['createdAt'];

  @Field(() => Date)
  updatedAt: WorkspaceRole['updatedAt'];
}
