import { Field, ID, ObjectType } from '@nestjs/graphql';

import type { User } from 'generated/prisma/client';

/** What any signed-in user may see about another one: no contact or identity data. */
@ObjectType()
export class PublicUserType implements Partial<User> {
  @Field(() => ID)
  id: string;

  @Field(() => String)
  code: string;

  @Field(() => String)
  name: string;

  @Field(() => String)
  firstSurname: string;

  @Field(() => String, { nullable: true })
  secondSurname: string | null;
}
