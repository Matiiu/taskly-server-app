import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';

import { AuditLogService } from '@/audit-log/audit-log.service';
import { AuditLogRepository } from '@/audit-log/audit-log.repository';
import { ONLY_ADMINS_AUDIT_LOGS_MESSAGE } from '@/audit-log/constants/audit-log.constants';
import {
  buildAuditLogEntry,
  buildHistoryEntry,
} from '@/common/testing/audit-log/factories/audit-log.factory';
import { buildSafeUser } from '@/common/testing/users/factories/users.factory';
import { AuditAction, AuditEntity } from 'generated/prisma/enums';

describe('AuditLogService', () => {
  let service: AuditLogService;
  let auditLogRepo: { create: jest.Mock; findHistoryPage: jest.Mock; findPage: jest.Mock };

  beforeEach(async () => {
    jest.restoreAllMocks();
    auditLogRepo = { create: jest.fn(), findHistoryPage: jest.fn(), findPage: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [AuditLogService, { provide: AuditLogRepository, useValue: auditLogRepo }],
    }).compile();

    service = module.get<AuditLogService>(AuditLogService);
  });

  describe('logAction', () => {
    const input = {
      userId: 'user-1',
      action: 'CREATE_TASK' as AuditAction,
      entityId: 'entity-1',
      entity: 'Task' as AuditEntity,
      description: 'Task created',
      before: null,
      after: null,
    };

    it('creates an audit log entry', async () => {
      auditLogRepo.create.mockResolvedValue({});

      await expect(service.logAction(input)).resolves.toBeUndefined();
      expect(auditLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'user-1', action: 'CREATE_TASK' }),
      );
    });

    it('saves the workspace, the description, the changes, the IP and the user agent', async () => {
      const update = {
        ...input,
        workspaceId: 'workspace-id-1',
        before: { title: 'Old' },
        after: { title: 'New' },
        ipAddress: '203.0.113.7',
        userAgent: 'Taskly/1.0',
      };

      await service.logAction(update);

      expect(auditLogRepo.create).toHaveBeenCalledWith(update);
    });

    it('throws BadRequestException when the database call fails', async () => {
      jest.spyOn(service['logger'], 'error').mockImplementation(() => undefined);
      auditLogRepo.create.mockRejectedValue(new Error('DB error'));

      await expect(service.logAction(input)).rejects.toThrow(BadRequestException);
    });
  });

  describe('history', () => {
    const entry = buildHistoryEntry();
    const defaults = { page: 1, limit: 10, sortOrder: 'desc' };

    beforeEach(() => {
      auditLogRepo.findHistoryPage.mockResolvedValue({ entries: [entry], total: 11 });
    });

    it('findTaskHistory returns the changes of the task and its assignees, newest first', async () => {
      const result = await service.findTaskHistory('task-id-1');

      expect(result.entries).toEqual([entry]);
      expect(result.meta).toMatchObject({ total: 11, page: 1, limit: 10, hasNextPage: true });
      expect(auditLogRepo.findHistoryPage).toHaveBeenCalledWith({
        ...defaults,
        filters: { entityId: 'task-id-1', entities: ['Task', 'TaskAssignee'] },
      });
    });

    it('findTaskHistory uses the given pagination', async () => {
      const pagination = { page: 2, limit: 5, sortOrder: 'asc' as const };

      await service.findTaskHistory('task-id-1', pagination);

      expect(auditLogRepo.findHistoryPage).toHaveBeenCalledWith(
        expect.objectContaining(pagination),
      );
    });

    it('findWorkspaceHistory adds the workspace to the filters', async () => {
      await service.findWorkspaceHistory('workspace-id-1', undefined, { userId: 'user-id-1' });

      expect(auditLogRepo.findHistoryPage).toHaveBeenCalledWith({
        ...defaults,
        filters: { userId: 'user-id-1', workspaceId: 'workspace-id-1' },
      });
    });

    it('findWorkspaceHistory never lets the filters choose another workspace', async () => {
      const filters = { userId: 'user-id-1', workspaceId: 'other-workspace' };

      await service.findWorkspaceHistory('workspace-id-1', undefined, filters);

      expect(auditLogRepo.findHistoryPage).toHaveBeenCalledWith({
        ...defaults,
        filters: { userId: 'user-id-1', workspaceId: 'workspace-id-1' },
      });
    });
  });

  describe('findMany', () => {
    it('returns the whole logs to an admin', async () => {
      const auditLog = buildAuditLogEntry();
      const filters = { workspaceId: 'workspace-id-1' };
      auditLogRepo.findPage.mockResolvedValue({ auditLogs: [auditLog], total: 1 });

      const result = await service.findMany(buildSafeUser({ role: 'ADMIN' }), undefined, filters);

      expect(result.auditLogs).toEqual([auditLog]);
      expect(result.meta).toMatchObject({ total: 1, page: 1, limit: 10, hasNextPage: false });
      expect(auditLogRepo.findPage).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        sortOrder: 'desc',
        filters,
      });
    });

    it('refuses anyone else without reading the logs', async () => {
      await expect(service.findMany(buildSafeUser({ role: 'USER' }))).rejects.toThrow(
        new ForbiddenException(ONLY_ADMINS_AUDIT_LOGS_MESSAGE),
      );
      expect(auditLogRepo.findPage).not.toHaveBeenCalled();
    });
  });
});
