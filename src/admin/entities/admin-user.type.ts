import { Field, ObjectType } from '@nestjs/graphql';

import type { SafeUser } from '@/users/types/users.type';
import { UserType } from '@/users/entities/user.type';
import { AuthProvider } from 'generated/prisma/enums';

/** Everything about a user except the password. Only for admins. */
@ObjectType()
export class AdminUserType extends UserType implements SafeUser {
  @Field(() => AuthProvider)
  source: AuthProvider;

  @Field(() => Boolean)
  active: boolean;

  @Field(() => Boolean, { description: 'The user cannot recover the account on their own' })
  deactivatedByAdmin: boolean;

  @Field(() => Date, { nullable: true })
  sessionsRevokedAt: Date | null;

  @Field(() => Date, { nullable: true })
  recoveryDate: Date | null;

  @Field(() => Date, { nullable: true })
  releasedAt: Date | null;
}
