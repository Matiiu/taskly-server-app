import type { PublicUserType } from '@/users/entities/public-user.type';
import type { Prisma } from 'generated/prisma/client';

/** Prisma `omit` that leaves the password hash out of a user read. */
export const OMIT_PASSWORD = { password: true } as const satisfies Prisma.UserOmit;

/** Days a deleted account can be recovered before it is released for good. */
export const ACCOUNT_RECOVERY_DAYS = 30;

/** Limits of the open user search: they make it harder to download the list of users. */
export const USER_SEARCH_MIN_LENGTH = 3;
export const USER_SEARCH_MAX_LENGTH = 100;
export const USER_SEARCH_MAX_RESULTS = 10;

export const USER_SEARCH_LENGTH_MESSAGE = `The search must have between ${USER_SEARCH_MIN_LENGTH} and ${USER_SEARCH_MAX_LENGTH} characters`;

/** Reads only what other users may see. `satisfies` keeps it in step with PublicUserType. */
export const PUBLIC_USER_SELECT = {
  id: true,
  code: true,
  name: true,
  firstSurname: true,
  secondSurname: true,
} as const satisfies Record<keyof PublicUserType, true>;
