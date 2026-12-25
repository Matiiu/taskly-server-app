import { ForbiddenException } from '@nestjs/common';

import { UserRole, type User } from 'generated/prisma/client';

export const ONLY_ADMINS_MESSAGE = 'Only admins can act on other users';

export const ADMIN_ONLY_MESSAGE = 'Only admins can list users';

export function assertIsAdmin(actor: Pick<User, 'role'>, message = ADMIN_ONLY_MESSAGE): void {
  if (actor.role !== UserRole.ADMIN) {
    throw new ForbiddenException(message);
  }
}

/** Users may act on themselves; acting on someone else requires ADMIN. */
export function assertCanActOnUser(actor: Pick<User, 'id' | 'role'>, targetId: User['id']): void {
  if (actor.id !== targetId && actor.role !== UserRole.ADMIN) {
    throw new ForbiddenException(ONLY_ADMINS_MESSAGE);
  }
}
