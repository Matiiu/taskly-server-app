import { EVENTS } from '@/common/constants/events.constants';
import { createAppEventEmitterMock } from '@/common/testing/common/mocks/app-event-emitter.mock';
import { buildWorkspace } from '@/common/testing/workspace/factories/workspace.factory';
import { DEFAULT_WORKSPACE_NAME } from '@/workspace/constants/workspace.constants';
import { WorkspaceRelation } from '@/workspace/enums/workspace-relation.enums';
import { WorkspaceService } from '@/workspace/workspace.service';

const USER_ID = 'user-id-1';

describe('WorkspaceService', () => {
  const repo = { create: jest.fn(), findManyByUser: jest.fn(), incrementTaskSequence: jest.fn() };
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
});
