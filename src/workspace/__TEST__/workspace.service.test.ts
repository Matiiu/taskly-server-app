import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';

import { EVENTS } from '@/common/constants/events.constants';
import { createAppEventEmitterMock } from '@/common/testing/common/mocks/app-event-emitter.mock';
import { buildWorkspace } from '@/common/testing/workspace/factories/workspace.factory';
import { DEFAULT_WORKSPACE_NAME } from '@/workspace/constants/workspace.constants';
import { WorkspaceRelation } from '@/workspace/enums/workspace-relation.enums';
import { WorkspaceService } from '@/workspace/workspace.service';
import { Prisma } from 'generated/prisma/client';

const USER_ID = 'user-id-1';

const toSnapshot = (workspace: ReturnType<typeof buildWorkspace>) => ({
  id: workspace.id,
  name: workspace.name,
  code: workspace.code,
  taskPrefix: workspace.taskPrefix,
  description: workspace.description,
  isDefault: workspace.isDefault,
  ownerId: workspace.ownerId,
});

describe('WorkspaceService', () => {
  const repo = {
    create: jest.fn(),
    findById: jest.fn(),
    findConflicting: jest.fn(),
    findManyByUser: jest.fn(),
    update: jest.fn(),
    deactivate: jest.fn(),
    incrementTaskSequence: jest.fn(),
  };
  let eventEmitter: ReturnType<typeof createAppEventEmitterMock>;
  let service: WorkspaceService;

  beforeEach(() => {
    jest.resetAllMocks();
    eventEmitter = createAppEventEmitterMock();
    service = new WorkspaceService(repo as never, eventEmitter as never);
  });

  it('createDefault creates the default workspace for the owner', async () => {
    await service.createDefault(USER_ID);

    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: DEFAULT_WORKSPACE_NAME, isDefault: true, ownerId: USER_ID }),
      undefined,
    );
  });

  it('notifyCreated logs the creation and announces the workspace', () => {
    service.notifyCreated(buildWorkspace(), USER_ID);

    expect(eventEmitter.emitAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'CREATE_WORKSPACE', userId: USER_ID }),
    );
    expect(eventEmitter.emit).toHaveBeenCalledWith(EVENTS.WORKSPACE_CREATED, {
      workspaceId: 'workspace-id-1',
    });
  });

  it.each([
    ['owner', USER_ID, [], [WorkspaceRelation.CREATED]],
    ['member', 'other', [{ userId: USER_ID }], [WorkspaceRelation.ASSIGNED]],
    [
      'owner and member',
      USER_ID,
      [{ userId: USER_ID }],
      [WorkspaceRelation.CREATED, WorkspaceRelation.ASSIGNED],
    ],
  ])('findManyByUser reports the relation of an %s', async (_, ownerId, members, relations) => {
    repo.findManyByUser.mockResolvedValue([buildWorkspace({ ownerId, members })]);

    const [workspace] = await service.findManyByUser(USER_ID);

    expect(workspace.relations).toEqual(relations);
    expect(workspace).not.toHaveProperty('members');
  });

  it('reserveTaskSequence returns the number from the repository', async () => {
    repo.incrementTaskSequence.mockResolvedValue(2);

    await expect(service.reserveTaskSequence('workspace-id-1')).resolves.toBe(2);
  });

  describe('create', () => {
    const input = { name: 'Home', taskPrefix: 'HOME' };

    it('saves a workspace that is not the default one, announces it and returns it', async () => {
      const workspace = buildWorkspace({ ...input, isDefault: false });
      repo.findConflicting.mockResolvedValue(null);
      repo.create.mockResolvedValue(workspace);

      const result = await service.create(USER_ID, input);

      expect(repo.create).toHaveBeenCalledWith({
        ...input,
        code: expect.stringMatching(/^WS-[A-Z0-9]{6}$/) as string,
        description: null,
        isDefault: false,
        ownerId: USER_ID,
      });
      expect(result).toMatchObject({ ...input, relations: [WorkspaceRelation.CREATED] });
      expect(eventEmitter.emit).toHaveBeenCalledWith(EVENTS.WORKSPACE_CREATED, {
        workspaceId: workspace.id,
      });
    });

    it.each([
      [
        'task prefix',
        { taskPrefix: 'HOME', active: true },
        'Another workspace already uses the task prefix HOME',
      ],
      [
        'name',
        { taskPrefix: 'OTHER', active: false },
        'A deleted workspace already uses the name Home',
      ],
    ])('rejects a %s the user already has', async (_, conflict, message) => {
      repo.findConflicting.mockResolvedValue(conflict);

      await expect(service.create(USER_ID, input)).rejects.toThrow(new ConflictException(message));
      expect(repo.create).not.toHaveBeenCalled();
    });

    it('maps a unique violation from a concurrent create to a 409', async () => {
      repo.findConflicting.mockResolvedValue(null);
      repo.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: 'x' }),
      );

      await expect(service.create(USER_ID, input)).rejects.toThrow(ConflictException);
      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });

    it('rethrows any other error', async () => {
      const boom = new Error('db down');
      repo.findConflicting.mockResolvedValue(null);
      repo.create.mockRejectedValue(boom);

      await expect(service.create(USER_ID, input)).rejects.toBe(boom);
    });
  });

  describe('update', () => {
    const MEMBER_ID = 'user-id-2';
    const existing = buildWorkspace({ name: 'Home', taskPrefix: 'HOME' });

    beforeEach(() => {
      repo.findById.mockResolvedValue(existing);
      repo.findConflicting.mockResolvedValue(null);
    });

    it('updates the workspace, logs it before and after, and reports the relation of the user', async () => {
      const updated = { ...existing, name: 'Casa', members: [{ userId: MEMBER_ID }] };
      repo.update.mockResolvedValue(updated);

      const result = await service.update(MEMBER_ID, existing.id, { name: 'Casa' });

      expect(repo.update).toHaveBeenCalledWith(existing.id, MEMBER_ID, { name: 'Casa' });
      expect(result).toMatchObject({ name: 'Casa', relations: [WorkspaceRelation.ASSIGNED] });
      expect(eventEmitter.emitAuditLog).toHaveBeenCalledWith({
        userId: MEMBER_ID,
        action: 'UPDATE_WORKSPACE',
        entityId: existing.id,
        entity: 'Workspace',
        description: 'Workspace "Casa" was updated',
        before: toSnapshot(existing),
        after: toSnapshot(updated),
      });
    });

    it.each([
      [{ name: 'Casa' }, { name: 'Casa', taskPrefix: 'HOME' }],
      [{ taskPrefix: 'CASA' }, { name: 'Home', taskPrefix: 'CASA' }],
    ])('checks %j against the other workspaces of the owner', async (input, expected) => {
      repo.update.mockResolvedValue(existing);

      await service.update(MEMBER_ID, existing.id, input);

      expect(repo.findConflicting).toHaveBeenCalledWith({
        ...expected,
        ownerId: USER_ID,
        excludeId: existing.id,
      });
    });

    it('rejects a prefix that another workspace uses', async () => {
      repo.findConflicting.mockResolvedValue({ taskPrefix: 'CASA', active: true });

      await expect(service.update(USER_ID, existing.id, { taskPrefix: 'CASA' })).rejects.toThrow(
        new ConflictException('Another workspace already uses the task prefix CASA'),
      );
      expect(repo.update).not.toHaveBeenCalled();
    });

    it('maps a unique violation from a concurrent change to a 409', async () => {
      repo.update.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: 'x' }),
      );

      await expect(service.update(USER_ID, existing.id, { name: 'Casa' })).rejects.toThrow(
        ConflictException,
      );
      expect(eventEmitter.emitAuditLog).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the workspace does not exist', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.update(USER_ID, 'nope', {})).rejects.toThrow(NotFoundException);
      expect(repo.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    afterEach(() => jest.useRealTimers());

    it('hides the workspace with 30 days to recover it, and logs it', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
      const workspace = buildWorkspace({ isDefault: false });
      repo.findById.mockResolvedValue(workspace);
      repo.deactivate.mockResolvedValue({ ...workspace, active: false });

      const result = await service.remove(USER_ID, workspace.id);

      expect(repo.deactivate).toHaveBeenCalledWith(
        workspace.id,
        new Date('2026-01-31T00:00:00.000Z'),
      );
      expect(result).toMatchObject({ id: workspace.id, relations: [WorkspaceRelation.CREATED] });
      expect(eventEmitter.emitAuditLog).toHaveBeenCalledWith({
        userId: USER_ID,
        action: 'INACTIVATE_WORKSPACE',
        entityId: workspace.id,
        entity: 'Workspace',
        description: 'Workspace "My workspace" was deleted',
        before: toSnapshot(workspace),
        after: null,
      });
    });

    it('refuses to remove the default workspace', async () => {
      repo.findById.mockResolvedValue(buildWorkspace({ isDefault: true }));

      await expect(service.remove(USER_ID, 'workspace-id-1')).rejects.toThrow(
        new BadRequestException('The default workspace cannot be removed'),
      );
      expect(repo.deactivate).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the workspace does not exist', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.remove(USER_ID, 'nope')).rejects.toThrow(NotFoundException);
      expect(repo.deactivate).not.toHaveBeenCalled();
    });
  });

  describe('findByIdOrThrow', () => {
    it('returns the workspace', async () => {
      const workspace = buildWorkspace();
      repo.findById.mockResolvedValue(workspace);

      await expect(service.findByIdOrThrow(workspace.id)).resolves.toBe(workspace);
    });

    it('throws NotFoundException when it does not exist', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.findByIdOrThrow('nope')).rejects.toThrow(
        new NotFoundException('Workspace not found'),
      );
    });
  });
});
