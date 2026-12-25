import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { AuditLogRepository, type AuditLogFilters } from '@/audit-log/audit-log.repository';
import {
  ONLY_ADMINS_AUDIT_LOGS_MESSAGE,
  TASK_HISTORY_ENTITIES,
} from '@/audit-log/constants/audit-log.constants';
import { AuditLogsFiltersInput } from '@/audit-log/dto/audit-logs-filters.input';
import { CreateAuditLogInput } from '@/audit-log/dto/create-audit-log.input';
import { HistoryFiltersInput } from '@/audit-log/dto/history-filters.input';
import { PaginatedAuditLogsType } from '@/audit-log/entities/paginated-audit-logs.type';
import { PaginatedHistoryType } from '@/audit-log/entities/paginated-history.type';
import { LIMIT_DEFAULT, PAGE_DEFAULT } from '@/common/constants/pagination.constants';
import { PaginationArgsInput } from '@/common/dto/pagination-args.input';
import { paginationMeta } from '@/common/utils/pagination.util';
import type { SafeUser } from '@/users/types/users.type';
import { assertIsAdmin } from '@/users/utils/user-access.util';
import type { Task, Workspace } from 'generated/prisma/client';

@Injectable()
export class AuditLogService {
  private readonly logger = new Logger(AuditLogService.name);

  constructor(private readonly auditLogRepo: AuditLogRepository) {}

  async logAction(input: CreateAuditLogInput): Promise<void> {
    try {
      await this.auditLogRepo.create({
        userId: input.userId,
        action: input.action,
        entityId: input.entityId,
        entity: input.entity,
        workspaceId: input.workspaceId ?? undefined,
        description: input.description,
        before: input.before ?? undefined,
        after: input.after ?? undefined,
        ipAddress: input.ipAddress ?? undefined,
        userAgent: input.userAgent ?? undefined,
      });
    } catch (error) {
      this.logger.error('Failed to log audit action', error);
      throw new BadRequestException('Failed to log audit action');
    }
  }

  /** Changes of one task and its assignees, newest first. */
  findTaskHistory(
    taskId: Task['id'],
    pagination?: PaginationArgsInput,
  ): Promise<PaginatedHistoryType> {
    return this.findHistory({ entityId: taskId, entities: TASK_HISTORY_ENTITIES }, pagination);
  }

  /** Everything that happened in a workspace, deleted tasks included, newest first. */
  findWorkspaceHistory(
    workspaceId: Workspace['id'],
    pagination?: PaginationArgsInput,
    filters?: HistoryFiltersInput,
  ): Promise<PaginatedHistoryType> {
    return this.findHistory({ ...filters, workspaceId }, pagination);
  }

  /** Every log of the app, with the IP address and user agent. Only for admins. */
  async findMany(
    actor: SafeUser,
    { limit = LIMIT_DEFAULT, page = PAGE_DEFAULT, sortOrder = 'desc' }: PaginationArgsInput = {},
    filters: AuditLogsFiltersInput = {},
  ): Promise<PaginatedAuditLogsType> {
    assertIsAdmin(actor, ONLY_ADMINS_AUDIT_LOGS_MESSAGE);

    const { auditLogs, total } = await this.auditLogRepo.findPage({
      page,
      limit,
      sortOrder,
      filters,
    });

    return { auditLogs, meta: paginationMeta(total, page, limit) };
  }

  private async findHistory(
    filters: AuditLogFilters,
    { limit = LIMIT_DEFAULT, page = PAGE_DEFAULT, sortOrder = 'desc' }: PaginationArgsInput = {},
  ): Promise<PaginatedHistoryType> {
    const { entries, total } = await this.auditLogRepo.findHistoryPage({
      page,
      limit,
      sortOrder,
      filters,
    });

    return { entries, meta: paginationMeta(total, page, limit) };
  }
}
