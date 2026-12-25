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
