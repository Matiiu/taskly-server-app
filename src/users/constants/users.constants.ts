import type { PublicUserType } from '@/users/entities/public-user.type';
import type { Prisma } from 'generated/prisma/client';

/** Prisma `omit` that leaves the password hash out of a user read. */
export const OMIT_PASSWORD = { password: true } as const satisfies Prisma.UserOmit;

/** Days a deleted account can be recovered before it is released for good. */
export const ACCOUNT_RECOVERY_DAYS = 30;

/** Reads only what other users may see. `satisfies` keeps it in step with PublicUserType. */
export const PUBLIC_USER_SELECT = {
  id: true,
  code: true,
  name: true,
  firstSurname: true,
  secondSurname: true,
} as const satisfies Record<keyof PublicUserType, true>;
