import { Injectable } from '@nestjs/common';

import { AuditLogService } from '@/audit-log/audit-log.service';
import { AuditLogsFiltersInput } from '@/audit-log/dto/audit-logs-filters.input';
import { PaginatedAuditLogsType } from '@/audit-log/entities/paginated-audit-logs.type';
import { PaginationArgsInput } from '@/common/dto/pagination-args.input';
import { PaginatedUsersType } from '@/users/entities/paginated-users.type';
import type { SafeUser } from '@/users/types/users.type';
import { UsersService } from '@/users/users.service';

/**
 * What only admins can do, on top of the services of each feature.
 * Those services check the role again, so the actor is always passed on.
 */
@Injectable()
export class AdminService {
  constructor(
    private readonly usersService: UsersService,
    private readonly auditLogService: AuditLogService,
  ) {}

  findUsers(actor: SafeUser, pagination?: PaginationArgsInput): Promise<PaginatedUsersType> {
    return this.usersService.findMany(actor, pagination);
  }

  findAuditLogs(
    actor: SafeUser,
    pagination?: PaginationArgsInput,
    filters?: AuditLogsFiltersInput,
  ): Promise<PaginatedAuditLogsType> {
    return this.auditLogService.findMany(actor, pagination, filters);
  }
}
