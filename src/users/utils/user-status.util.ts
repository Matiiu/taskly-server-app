import { ForbiddenException } from '@nestjs/common';
import type { User } from 'generated/prisma/client';

export const USER_DEACTIVATED_MESSAGE = 'Account is deactivated';

/** An account that an admin deactivated: the user can't recover it. */
export const DEACTIVATED_BY_ADMIN_MESSAGE =
  'This account was deactivated by an administrator and cannot be recovered';

export function assertUserIsActive(user: Pick<User, 'active'>): void {
  if (!user.active) {
    throw new ForbiddenException(USER_DEACTIVATED_MESSAGE);
  }
}
