import { UseGuards } from '@nestjs/common';
import { Args, ID, Query, Resolver } from '@nestjs/graphql';

import { AuditLogService } from '@/audit-log/audit-log.service';
import { AuditLogsFiltersInput } from '@/audit-log/dto/audit-logs-filters.input';
import { HistoryFiltersInput } from '@/audit-log/dto/history-filters.input';
import { PaginatedAuditLogsType } from '@/audit-log/entities/paginated-audit-logs.type';
import { PaginatedHistoryType } from '@/audit-log/entities/paginated-history.type';
import { Can } from '@/authorization/decorators/can.decorator';
import { PolicyGuard } from '@/authorization/guards/policy.guard';
import { PaginationArgsInput } from '@/common/dto/pagination-args.input';
import { CurrentUser } from '@/login/decorators/current-user.decorator';
import { JwtAuthGuard } from '@/login/guards/jwt-auth.guard';
import type { SafeUser } from '@/users/types/users.type';
import type { Task, Workspace } from 'generated/prisma/client';

@Resolver()
@UseGuards(JwtAuthGuard)
export class AuditLogResolver {
  constructor(private readonly auditLogService: AuditLogService) {}

  @Query(() => PaginatedHistoryType, { name: 'taskHistory' })
  @Can('task.viewHistory')
  @UseGuards(PolicyGuard)
  findTaskHistory(
    @Args('taskId', { type: () => ID }) taskId: Task['id'],
    @Args('pagination', { type: () => PaginationArgsInput, nullable: true })
    pagination?: PaginationArgsInput,
  ): Promise<PaginatedHistoryType> {
    return this.auditLogService.findTaskHistory(taskId, pagination);
  }

  @Query(() => PaginatedHistoryType, { name: 'workspaceHistory' })
  @Can('workspace.viewHistory')
  @UseGuards(PolicyGuard)
  findWorkspaceHistory(
    @Args('workspaceId', { type: () => ID }) workspaceId: Workspace['id'],
    @Args('pagination', { type: () => PaginationArgsInput, nullable: true })
    pagination?: PaginationArgsInput,
    @Args('filters', { type: () => HistoryFiltersInput, nullable: true })
    filters?: HistoryFiltersInput,
  ): Promise<PaginatedHistoryType> {
    return this.auditLogService.findWorkspaceHistory(workspaceId, pagination, filters);
  }

  @Query(() => PaginatedAuditLogsType, { name: 'auditLogs' })
  findMany(
    @CurrentUser() actor: SafeUser,
    @Args('pagination', { type: () => PaginationArgsInput, nullable: true })
    pagination?: PaginationArgsInput,
    @Args('filters', { type: () => AuditLogsFiltersInput, nullable: true })
    filters?: AuditLogsFiltersInput,
  ): Promise<PaginatedAuditLogsType> {
    return this.auditLogService.findMany(actor, pagination, filters);
  }
}
