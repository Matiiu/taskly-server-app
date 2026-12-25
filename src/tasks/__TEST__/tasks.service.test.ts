import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';

import { TasksService } from '@/tasks/tasks.service';
import { TasksRepository } from '@/tasks/tasks.repository';
import { TaskRelation } from '@/tasks/enums/task-relation.enums';
import { AppEventEmitterService } from '@/common/event-emitter.service';
import { StatusesService } from '@/statuses/statuses.service';
import { CategoriesService } from '@/categories/categories.service';
import { PrismaService } from '@/prisma/prisma.service';
import { WorkspaceService } from '@/workspace/workspace.service';
import { createWorkspaceServiceMock } from '@/common/testing/workspace/mocks/workspace-service.mock';
import { createAppEventEmitterMock } from '@/common/testing/common/mocks/app-event-emitter.mock';
import { LIMIT_DEFAULT, PAGE_DEFAULT } from '@/common/constants/pagination.constants';

const USER_ID = 'user-id-1';
const WORKSPACE_ID = 'workspace-id-1';
const TX = { tx: true };

describe('TasksService', () => {
  let service: TasksService;
  let tasksRepo: { findPage: jest.Mock; create: jest.Mock };
  let workspaceService: ReturnType<typeof createWorkspaceServiceMock>;

  beforeEach(async () => {
    tasksRepo = {
      findPage: jest.fn().mockResolvedValue({ tasks: [], total: 0 }),
      create: jest.fn(),
    };
    workspaceService = createWorkspaceServiceMock();
    const prisma = { $transaction: jest.fn((run: (tx: unknown) => unknown) => run(TX)) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksService,
        { provide: TasksRepository, useValue: tasksRepo },
        { provide: AppEventEmitterService, useValue: createAppEventEmitterMock() },
        { provide: StatusesService, useValue: {} },
        { provide: CategoriesService, useValue: {} },
        { provide: WorkspaceService, useValue: workspaceService },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(TasksService);
  });

  describe('create', () => {
    const input = { title: 'T', description: null, dueDate: null };

    it('gives each task the next number, reserved in the same transaction', async () => {
      workspaceService.reserveTaskSequence.mockResolvedValueOnce(1).mockResolvedValueOnce(2);
      tasksRepo.create.mockImplementation((data: { sequenceNumber: number }) => ({
        ...data,
        id: `task-${data.sequenceNumber}`,
        workspace: { taskPrefix: 'TASK' },
        assignees: [],
        status: null,
        category: null,
      }));

      const first = await service.create(USER_ID, WORKSPACE_ID, input);
      const second = await service.create(USER_ID, WORKSPACE_ID, input);

      expect([first.code, second.code]).toEqual(['TASK-1', 'TASK-2']);
      expect(workspaceService.reserveTaskSequence).toHaveBeenCalledWith(WORKSPACE_ID, TX);
      expect(tasksRepo.create).toHaveBeenLastCalledWith(
        expect.objectContaining({ sequenceNumber: 2 }),
        TX,
      );
    });

    it('throws BadRequestException when the task cannot be saved', async () => {
      tasksRepo.create.mockRejectedValue(new Error('db down'));

      await expect(service.create(USER_ID, WORKSPACE_ID, input)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('findMany', () => {
    it('calls the repository with defaults and no active flag', async () => {
      const result = await service.findMany(USER_ID);

      expect(tasksRepo.findPage).toHaveBeenCalledWith({
        userId: USER_ID,
        page: PAGE_DEFAULT,
        limit: LIMIT_DEFAULT,
        sortOrder: 'desc',
        search: null,
        relations: undefined,
      });
      expect(result.tasks).toEqual([]);
      expect(result.meta).toMatchObject({ total: 0, page: PAGE_DEFAULT, limit: LIMIT_DEFAULT });
    });

    it('passes explicit pagination and filters to the repository', async () => {
      await service.findMany(
        USER_ID,
        { page: 2, limit: 5, sortOrder: 'asc' },
        { search: 'report', relations: [TaskRelation.CREATED] },
      );

      expect(tasksRepo.findPage).toHaveBeenCalledWith({
        userId: USER_ID,
        page: 2,
        limit: 5,
        sortOrder: 'asc',
        search: 'report',
        relations: [TaskRelation.CREATED],
      });
    });
  });
});
