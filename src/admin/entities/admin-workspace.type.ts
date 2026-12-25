import { Field, ID, ObjectType } from '@nestjs/graphql';

import { PublicUserType } from '@/users/entities/public-user.type';
import type { Workspace } from 'generated/prisma/client';

@ObjectType()
export class AdminWorkspaceType implements Partial<Workspace> {
  @Field(() => ID)
  id: string;

  @Field(() => String)
  name: string;

  @Field(() => String)
  code: string;

  @Field(() => String)
  taskPrefix: string;

  @Field(() => String, { nullable: true })
  description: string | null;

  @Field(() => Boolean)
  isDefault: boolean;

  @Field(() => Boolean)
  active: boolean;

  @Field(() => Date, { nullable: true })
  recoveryDate: Date | null;

  @Field(() => Date, { nullable: true })
  releasedAt: Date | null;

  @Field(() => Date)
  createdAt: Date;

  @Field(() => Date)
  updatedAt: Date;

  @Field(() => PublicUserType)
  owner: PublicUserType;
}
