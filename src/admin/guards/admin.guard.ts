import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';

import { getVerifiedSession } from '@/login/utils/verified-session.util';
import { assertIsAdmin } from '@/users/utils/user-access.util';

/** Lets only users with the ADMIN role through. Must run after JwtAuthGuard. */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    assertIsAdmin(getVerifiedSession(context).user);

    return true;
  }
}
