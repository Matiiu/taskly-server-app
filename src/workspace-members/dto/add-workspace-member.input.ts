import { Field, ID, InputType } from '@nestjs/graphql';
import { IsNotEmpty, IsString } from 'class-validator';

import type { User, WorkspaceRole } from 'generated/prisma/client';

@InputType()
export class AddWorkspaceMemberInput {
  @Field(() => ID)
  @IsNotEmpty()
  @IsString()
  userId: User['id'];

  @Field(() => ID)
  @IsNotEmpty()
  @IsString()
  roleId: WorkspaceRole['id'];
}
