import { UseGuards } from '@nestjs/common';
import { Args, Query, Resolver } from '@nestjs/graphql';

import { AdminService } from '@/admin/admin.service';
import { AdminGuard } from '@/admin/guards/admin.guard';
import { AuditLogsFiltersInput } from '@/audit-log/dto/audit-logs-filters.input';
import { PaginatedAuditLogsType } from '@/audit-log/entities/paginated-audit-logs.type';
import { PaginationArgsInput } from '@/common/dto/pagination-args.input';
import { CurrentUser } from '@/login/decorators/current-user.decorator';
import { JwtAuthGuard } from '@/login/guards/jwt-auth.guard';
import { PaginatedUsersType } from '@/users/entities/paginated-users.type';
import type { SafeUser } from '@/users/types/users.type';

/** Every operation here is only for admins: the guards are on the class, not on each method. */
@Resolver()
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminResolver {
  constructor(private readonly adminService: AdminService) {}

  @Query(() => PaginatedUsersType, { name: 'users' })
  findUsers(
    @CurrentUser() actor: SafeUser,
    @Args('pagination', { type: () => PaginationArgsInput, nullable: true })
    pagination?: PaginationArgsInput,
  ): Promise<PaginatedUsersType> {
    return this.adminService.findUsers(actor, pagination);
  }

  @Query(() => PaginatedAuditLogsType, { name: 'auditLogs' })
  findAuditLogs(
    @CurrentUser() actor: SafeUser,
    @Args('pagination', { type: () => PaginationArgsInput, nullable: true })
    pagination?: PaginationArgsInput,
    @Args('filters', { type: () => AuditLogsFiltersInput, nullable: true })
    filters?: AuditLogsFiltersInput,
  ): Promise<PaginatedAuditLogsType> {
    return this.adminService.findAuditLogs(actor, pagination, filters);
  }
}
