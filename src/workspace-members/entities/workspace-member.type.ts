import { Field, ObjectType } from '@nestjs/graphql';

import { PublicUserType } from '@/users/entities/public-user.type';
import { WorkspaceRoleType } from '@/workspace-roles/entities/workspace-role.type';
import type { WorkspaceMember } from 'generated/prisma/client';

@ObjectType()
export class WorkspaceMemberType {
  @Field(() => PublicUserType)
  user: PublicUserType;

  @Field(() => WorkspaceRoleType)
  role: WorkspaceRoleType;

  @Field(() => Date)
  joinedAt: WorkspaceMember['joinedAt'];
}
