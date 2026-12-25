import { Injectable } from '@nestjs/common';

import type { SortOrder } from '@/common/enums/pagination.enum';
import { ADMIN_ACTIONS } from '@/audit-log/constants/audit-log.constants';
import { addDays } from '@/common/utils/date.util';
import { PrismaService } from '@/prisma/prisma.service';
import type { Db } from '@/prisma/prisma.types';
import { PUBLIC_USER_SELECT } from '@/users/constants/users.constants';
import type { AuditLog, Prisma } from 'generated/prisma/client';

/** Same shape as HistoryEntryType, so the service returns the rows without mapping them. */
const HISTORY_ENTRY_SELECT = {
  id: true,
  action: true,
  entity: true,
  entityId: true,
  description: true,
  before: true,
  after: true,
  createdAt: true,
  user: { select: PUBLIC_USER_SELECT },
} satisfies Prisma.AuditLogSelect;

/** Same shape as AuditLogType. */
const AUDIT_LOG_SELECT = {
  ...HISTORY_ENTRY_SELECT,
  workspaceId: true,
  ipAddress: true,
  userAgent: true,
} satisfies Prisma.AuditLogSelect;

export type HistoryEntry = Prisma.AuditLogGetPayload<{ select: typeof HISTORY_ENTRY_SELECT }>;
export type AuditLogEntry = Prisma.AuditLogGetPayload<{ select: typeof AUDIT_LOG_SELECT }>;

export type CreateAuditLogData = Prisma.AuditLogUncheckedCreateInput;

export type AuditLogFilters = {
  workspaceId?: AuditLog['workspaceId'];
  userId?: AuditLog['userId'];
  actions?: AuditLog['action'][] | null;
  entities?: AuditLog['entity'][] | null;
  entityId?: AuditLog['entityId'] | null;
  from?: Date | null;
  to?: Date | null;
};

type FindPageData = {
  page: number;
  limit: number;
  sortOrder: SortOrder;
  filters: AuditLogFilters;
};

/** The page methods are not `db`-aware: a transaction client has no batch `$transaction([...])`. */
@Injectable()
export class AuditLogRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: CreateAuditLogData, db: Db = this.prisma): Promise<AuditLog> {
    return db.auditLog.create({ data });
  }

  /**
   * What the people of a workspace may see: never the IP address or user agent, nor what admins
   * did, not even in the total or when the filters ask for it.
   */
  async findHistoryPage(data: FindPageData): Promise<{ entries: HistoryEntry[]; total: number }> {
    const { where: filters, ...page } = this.toPageArgs(data);
    const where = { AND: [filters, { action: { notIn: ADMIN_ACTIONS } }] };

    const [entries, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({ where, select: HISTORY_ENTRY_SELECT, ...page }),
      this.prisma.auditLog.count({ where }),
    ]);

    return { entries, total };
  }

  /** The whole logs, with the IP address and user agent. */
  async findPage(data: FindPageData): Promise<{ auditLogs: AuditLogEntry[]; total: number }> {
    const { where, ...page } = this.toPageArgs(data);

    const [auditLogs, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({ where, select: AUDIT_LOG_SELECT, ...page }),
      this.prisma.auditLog.count({ where }),
    ]);

    return { auditLogs, total };
  }

  private toPageArgs({ page, limit, sortOrder, filters }: FindPageData) {
    const { workspaceId, userId, actions, entities, entityId, from, to } = filters;

    return {
      where: {
        ...(workspaceId && { workspaceId }),
        ...(userId && { userId }),
        ...(actions?.length && { action: { in: actions } }),
        ...(entities?.length && { entity: { in: entities } }),
        ...(entityId && { entityId }),
        // `to` is the start of its day: comparing with the next one includes the whole day
        ...((from || to) && {
          createdAt: { gte: from ?? undefined, lt: to ? addDays(to, 1) : undefined },
        }),
      },
      // The id breaks ties between logs of the same moment, so pages never repeat or skip one
      orderBy: [{ createdAt: sortOrder }, { id: sortOrder }],
      skip: (page - 1) * limit,
      take: limit,
    } satisfies Prisma.AuditLogFindManyArgs;
  }
}
