import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';

import { TasksService } from '@/tasks/tasks.service';
import type { TaskWithRelations } from '@/tasks/tasks.repository';
import { TasksRepository } from '@/tasks/tasks.repository';
import { TaskRelation } from '@/tasks/enums/task-relation.enums';
import { AppEventEmitterService } from '@/common/event-emitter.service';
import { StatusesService } from '@/statuses/statuses.service';
import { CategoriesService } from '@/categories/categories.service';
import { PrismaService } from '@/prisma/prisma.service';
import { WorkspaceService } from '@/workspace/workspace.service';
import { createWorkspaceServiceMock } from '@/common/testing/workspace/mocks/workspace-service.mock';
import { createAppEventEmitterMock } from '@/common/testing/common/mocks/app-event-emitter.mock';
import { buildTaskRow } from '@/common/testing/tasks/factories/tasks.factory';
import { LIMIT_DEFAULT, PAGE_DEFAULT } from '@/common/constants/pagination.constants';

const USER_ID = 'user-id-1';
const WORKSPACE_ID = 'workspace-id-1';
const TX = { tx: true };

/** A task as the repository returns it. */
const buildTask = (overrides: Parameters<typeof buildTaskRow>[0] = {}) =>
  ({
    ...buildTaskRow(overrides),
    sequenceNumber: 1,
    workspaceId: WORKSPACE_ID,
    workspace: { taskPrefix: 'TASK' },
    assignees: [],
  }) as unknown as TaskWithRelations;

/** What the audit log keeps of `buildTask()`: status and category have their own logs. */
const TASK_SNAPSHOT = {
  title: 'Finish unit tests',
  description: 'Add resolver coverage',
  dueDate: new Date('2024-01-10'),
};

describe('TasksService', () => {
  let service: TasksService;
  let tasksRepo: Record<'findPage' | 'create' | 'update' | 'deactivate', jest.Mock>;
  let statusesService: { findOrCreate: jest.Mock };
  let categoriesService: { findOrCreate: jest.Mock };
  let eventEmitter: ReturnType<typeof createAppEventEmitterMock>;
  let workspaceService: ReturnType<typeof createWorkspaceServiceMock>;

  beforeEach(async () => {
    tasksRepo = {
      findPage: jest.fn().mockResolvedValue({ tasks: [], total: 0 }),
      create: jest.fn(),
      update: jest.fn(),
      deactivate: jest.fn(),
    };
    statusesService = { findOrCreate: jest.fn() };
    categoriesService = { findOrCreate: jest.fn() };
    eventEmitter = createAppEventEmitterMock();
    workspaceService = createWorkspaceServiceMock();
    const prisma = { $transaction: jest.fn((run: (tx: unknown) => unknown) => run(TX)) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksService,
        { provide: TasksRepository, useValue: tasksRepo },
        { provide: AppEventEmitterService, useValue: eventEmitter },
        { provide: StatusesService, useValue: statusesService },
        { provide: CategoriesService, useValue: categoriesService },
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

    it('logs the new task without status or category', async () => {
      workspaceService.reserveTaskSequence.mockResolvedValue(1);
      tasksRepo.create.mockResolvedValue(buildTask({ status: null, category: null }));

      await service.create(USER_ID, WORKSPACE_ID, input);

      expect(eventEmitter.emitAuditLog).toHaveBeenCalledWith({
        userId: USER_ID,
        action: 'CREATE_TASK',
        workspaceId: WORKSPACE_ID,
        entityId: 'task-id-1',
        entity: 'Task',
        description: 'Task "Finish unit tests" has been created',
        after: TASK_SNAPSHOT,
      });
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

  describe('changes to a loaded task', () => {
    // An assignee makes the change: the log must have them and not the creator
    const ACTOR_ID = 'assignee-id-1';
    const task = buildTask();
    const done = { id: 'status-id-2', name: 'Done', color: '#22c55e' };
    const home = { id: 'category-id-2', name: 'Home', color: '#ff0000' };

    const expectLog = (log: object) =>
      expect(eventEmitter.emitAuditLog).toHaveBeenCalledWith({
        userId: ACTOR_ID,
        entityId: task.id,
        entity: 'Task',
        workspaceId: WORKSPACE_ID,
        ...log,
      });

    it('update logs the names of the changed fields', async () => {
      tasksRepo.update.mockResolvedValue(buildTask({ title: 'New title', dueDate: null }));

      const result = await service.update(task, ACTOR_ID, { title: 'New title', dueDate: null });

      expect(result).toMatchObject({ id: task.id, title: 'New title', dueDate: null });
      expectLog({
        action: 'UPDATE_TASK',
        description: 'Task "Finish unit tests" was updated: title, dueDate',
        before: TASK_SNAPSHOT,
        after: { ...TASK_SNAPSHOT, title: 'New title', dueDate: null },
      });
    });

    it('updateStatus logs the old and new status', async () => {
      statusesService.findOrCreate.mockResolvedValue(done);
      tasksRepo.update.mockResolvedValue(buildTask({ status: done }));

      const result = await service.updateStatus(task, ACTOR_ID, { name: done.name });

      expect(result.status).toEqual(done);
      expect(statusesService.findOrCreate).toHaveBeenCalledWith(WORKSPACE_ID, { name: done.name });
      expect(tasksRepo.update).toHaveBeenCalledWith(task.id, { statusId: done.id });
      expectLog({
        action: 'UPDATE_TASK_STATUS',
        description: 'Status from "Pending" to "Done"',
        before: { status: { id: 'status-id-1', name: 'Pending' } },
        after: { status: { id: done.id, name: done.name } },
      });
    });

    it('updateCategory logs the old and new category', async () => {
      categoriesService.findOrCreate.mockResolvedValue(home);
      tasksRepo.update.mockResolvedValue(buildTask({ category: home }));

      const result = await service.updateCategory(task, ACTOR_ID, { name: home.name });

      expect(result.category).toEqual(home);
      expect(tasksRepo.update).toHaveBeenCalledWith(task.id, { categoryId: home.id });
      expectLog({
        action: 'UPDATE_TASK_CATEGORY',
        description: 'Category from "Work" to "Home"',
        before: { category: { id: 'category-id-1', name: 'Work' } },
        after: { category: { id: home.id, name: home.name } },
      });
    });

    it('says "None" when the task had no status or category', async () => {
      const emptyTask = buildTask({ status: null, category: null });
      statusesService.findOrCreate.mockResolvedValue(done);
      categoriesService.findOrCreate.mockResolvedValue(home);
      tasksRepo.update.mockResolvedValue(task);

      await service.updateStatus(emptyTask, ACTOR_ID, { name: done.name });
      await service.updateCategory(emptyTask, ACTOR_ID, { name: home.name });

      expect(eventEmitter.emitAuditLog).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          description: 'Status from "None" to "Done"',
          before: { status: null },
        }),
      );
      expect(eventEmitter.emitAuditLog).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          description: 'Category from "None" to "Home"',
          before: { category: null },
        }),
      );
    });

    it('remove hides the task and logs what it was', async () => {
      tasksRepo.deactivate.mockResolvedValue(task);

      const result = await service.remove(task, ACTOR_ID);

      expect(result.id).toBe(task.id);
      expect(tasksRepo.deactivate).toHaveBeenCalledWith(task.id);
      expectLog({
        action: 'INACTIVATE_TASK',
        description: 'Task "Finish unit tests" has been inactivated',
        before: TASK_SNAPSHOT,
        after: null,
      });
    });

    it.each([
      ['update', () => service.update(task, ACTOR_ID, { title: 'T' })],
      ['updateStatus', () => service.updateStatus(task, ACTOR_ID, { name: 'Done' })],
      ['updateCategory', () => service.updateCategory(task, ACTOR_ID, { name: 'Home' })],
      ['remove', () => service.remove(task, ACTOR_ID)],
    ])('%s throws BadRequestException and logs nothing when saving fails', async (_name, run) => {
      jest.spyOn(service['logger'], 'error').mockImplementation(() => undefined);
      statusesService.findOrCreate.mockResolvedValue(done);
      categoriesService.findOrCreate.mockResolvedValue(home);
      tasksRepo.update.mockRejectedValue(new Error('db down'));
      tasksRepo.deactivate.mockRejectedValue(new Error('db down'));

      await expect(run()).rejects.toThrow(BadRequestException);
      expect(eventEmitter.emitAuditLog).not.toHaveBeenCalled();
    });
  });
});
