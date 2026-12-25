import { createPrismaMock } from '@/common/testing/prisma/mocks/prisma.mock';
import { WorkspaceRepository } from '@/workspace/workspace.repository';

describe('WorkspaceRepository', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let repository: WorkspaceRepository;

  beforeEach(() => {
    prisma = createPrismaMock();
    repository = new WorkspaceRepository(prisma as never);
  });

  it('create saves the workspace', async () => {
    const data = {
      name: 'Home',
      code: 'ABC',
      taskPrefix: 'TASK',
      description: null,
      isDefault: true,
      ownerId: 'user-id-1',
    };

    await repository.create(data);

    expect(prisma.workspace.create).toHaveBeenCalledWith({ data });
  });

  it('findById only reads an active workspace', async () => {
    await repository.findById('workspace-id-1');

    expect(prisma.workspace.findUnique).toHaveBeenCalledWith({
      where: { id: 'workspace-id-1', active: true },
    });
  });

  it('findConflicting looks for the prefix, or the name of an unreleased workspace', async () => {
    await repository.findConflicting({ ownerId: 'user-id-1', name: 'Home', taskPrefix: 'HOME' });

    expect(prisma.workspace.findFirst).toHaveBeenCalledWith({
      where: {
        ownerId: 'user-id-1',
        OR: [{ taskPrefix: 'HOME' }, { name: 'Home', releasedAt: null }],
      },
      select: { taskPrefix: true, active: true },
    });
  });

  it('findConflicting skips the workspace being updated', async () => {
    await repository.findConflicting({
      ownerId: 'user-id-1',
      name: 'Home',
      taskPrefix: 'HOME',
      excludeId: 'workspace-id-1',
    });

    expect(prisma.workspace.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: { not: 'workspace-id-1' } }) as unknown,
      }),
    );
  });

  it('update changes the given fields and reads the membership of the user', async () => {
    await repository.update('workspace-id-1', 'user-id-2', { name: 'Casa', description: null });

    expect(prisma.workspace.update).toHaveBeenCalledWith({
      where: { id: 'workspace-id-1' },
      data: { name: 'Casa', taskPrefix: undefined, description: null },
      include: { members: { where: { userId: 'user-id-2' }, select: { userId: true } } },
    });
  });

  it('deactivate hides the workspace until the recovery date', async () => {
    const recoveryDate = new Date('2026-02-01');

    await repository.deactivate('workspace-id-1', recoveryDate);

    expect(prisma.workspace.update).toHaveBeenCalledWith({
      where: { id: 'workspace-id-1' },
      data: { active: false, recoveryDate },
    });
  });

  it('findManyByUser reads active workspaces owned by or shared with the user', async () => {
    prisma.workspace.findMany.mockResolvedValue([]);

    await repository.findManyByUser('user-id-1');

    expect(prisma.workspace.findMany).toHaveBeenCalledWith({
      where: {
        active: true,
        OR: [{ ownerId: 'user-id-1' }, { members: { some: { userId: 'user-id-1' } } }],
      },
      include: { members: { where: { userId: 'user-id-1' }, select: { userId: true } } },
      orderBy: { createdAt: 'asc' },
    });
  });

  it('incrementTaskSequence increments atomically and returns the new number', async () => {
    prisma.workspace.update.mockResolvedValue({ lastTaskSequence: 4 });

    await expect(repository.incrementTaskSequence('workspace-id-1')).resolves.toBe(4);
    expect(prisma.workspace.update).toHaveBeenCalledWith({
      where: { id: 'workspace-id-1' },
      data: { lastTaskSequence: { increment: 1 } },
      select: { lastTaskSequence: true },
    });
  });
});
