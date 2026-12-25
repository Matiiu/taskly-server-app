import { AuditLogRepository, type CreateAuditLogData } from '@/audit-log/audit-log.repository';
import {
  buildAuditLogEntry,
  buildHistoryEntry,
} from '@/common/testing/audit-log/factories/audit-log.factory';
import { createPrismaMock } from '@/common/testing/prisma/mocks/prisma.mock';
import { addDays } from '@/common/utils/date.util';
import type { PrismaService } from '@/prisma/prisma.service';
import type { Db } from '@/prisma/prisma.types';

// Written out on purpose: adding a private field such as the email or the IP must fail here
const HISTORY_ENTRY_SELECT = {
  id: true,
  action: true,
  entity: true,
  entityId: true,
  description: true,
  before: true,
  after: true,
  createdAt: true,
  user: {
    select: { id: true, code: true, name: true, firstSurname: true, secondSurname: true },
  },
};

/** Written out too: users must never see what admins did. */
const visibleToUsers = (filters: object) => ({
  AND: [
    filters,
    {
      action: {
        notIn: [
          'ADMIN_ACTIVATE_WORKSPACE',
          'ADMIN_DEACTIVATE_WORKSPACE',
          'ADMIN_ACTIVATE_TASK',
          'ADMIN_DEACTIVATE_TASK',
          'ADMIN_ACTIVATE_USER',
          'ADMIN_DEACTIVATE_USER',
        ],
      },
    },
  ],
});

describe('AuditLogRepository', () => {
  const data: CreateAuditLogData = {
    userId: 'user-id-1',
    action: 'CREATE_TASK',
    entity: 'Task',
    entityId: 'task-id-1',
    description: 'Task "T" has been created',
  };
  let prisma: ReturnType<typeof createPrismaMock>;
  let repository: AuditLogRepository;

  beforeEach(() => {
    prisma = createPrismaMock();
    repository = new AuditLogRepository(prisma as unknown as PrismaService);
  });

  it('create saves the entry and returns it', async () => {
    const saved = { id: 'log-id-1', ...data };
    prisma.auditLog.create.mockResolvedValue(saved);

    await expect(repository.create(data)).resolves.toBe(saved);
    expect(prisma.auditLog.create).toHaveBeenCalledWith({ data });
  });

  it('create uses the transaction client when given', async () => {
    const tx = createPrismaMock();

    await repository.create(data, tx as unknown as Db);

    expect(tx.auditLog.create).toHaveBeenCalledWith({ data });
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  describe('pages', () => {
    const page = { page: 2, limit: 5, sortOrder: 'desc' as const, filters: {} };
    const pageArgs = {
      where: {},
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: 5,
      take: 5,
    };

    it('findHistoryPage reads no IP address, user agent or admin action', async () => {
      const entry = buildHistoryEntry();
      prisma.auditLog.findMany.mockResolvedValue([entry]);
      prisma.auditLog.count.mockResolvedValue(6);

      await expect(repository.findHistoryPage(page)).resolves.toEqual({
        entries: [entry],
        total: 6,
      });
      expect(prisma.auditLog.findMany).toHaveBeenCalledWith({
        ...pageArgs,
        where: visibleToUsers({}),
        select: HISTORY_ENTRY_SELECT,
      });
      expect(prisma.auditLog.count).toHaveBeenCalledWith({ where: visibleToUsers({}) });
    });

    it('findPage also reads the workspace, the IP address and the user agent', async () => {
      const auditLog = buildAuditLogEntry();
      prisma.auditLog.findMany.mockResolvedValue([auditLog]);
      prisma.auditLog.count.mockResolvedValue(6);

      await expect(repository.findPage(page)).resolves.toEqual({
        auditLogs: [auditLog],
        total: 6,
      });
      expect(prisma.auditLog.findMany).toHaveBeenCalledWith({
        ...pageArgs,
        select: { ...HISTORY_ENTRY_SELECT, workspaceId: true, ipAddress: true, userAgent: true },
      });
      expect(prisma.auditLog.count).toHaveBeenCalledWith({ where: {} });
    });

    const from = new Date('2024-01-01');
    const to = new Date('2024-02-01');
    const dayAfterTo = addDays(to, 1);

    it.each([
      ['workspaceId', { workspaceId: 'w' }, { workspaceId: 'w' }],
      ['userId', { userId: 'u' }, { userId: 'u' }],
      ['actions', { actions: ['CREATE_TASK' as const] }, { action: { in: ['CREATE_TASK'] } }],
      ['entities', { entities: ['Task' as const] }, { entity: { in: ['Task'] } }],
      ['entityId', { entityId: 't' }, { entityId: 't' }],
      ['from', { from }, { createdAt: { gte: from, lt: undefined } }],
      ['to', { to }, { createdAt: { gte: undefined, lt: dayAfterTo } }],
      ['from and to', { from, to }, { createdAt: { gte: from, lt: dayAfterTo } }],
      ['empty lists', { actions: [], entities: [] }, {}],
      ['nulls', { userId: null, actions: null, entityId: null, from: null, to: null }, {}],
    ])('filters by %s', async (_name, filters, expected) => {
      const where = visibleToUsers(expected);

      await repository.findHistoryPage({ ...page, filters });

      expect(prisma.auditLog.findMany).toHaveBeenCalledWith(expect.objectContaining({ where }));
      expect(prisma.auditLog.count).toHaveBeenCalledWith({ where });
    });
  });
});
