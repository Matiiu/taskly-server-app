import { WorkspaceRolesRepository } from '@/workspace-roles/workspace-roles.repository';
import { PrismaService } from '@/prisma/prisma.service';
import { createPrismaMock } from '@/common/testing/prisma/mocks/prisma.mock';
import { buildWorkspaceRole } from '@/common/testing/workspace-roles/factories/workspace-roles.factory';

const WORKSPACE_ID = 'workspace-id-1';

describe('WorkspaceRolesRepository', () => {
  let repository: WorkspaceRolesRepository;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(() => {
    prisma = createPrismaMock();
    repository = new WorkspaceRolesRepository(prisma as unknown as PrismaService);
  });

  describe('existsInWorkspace', () => {
    it('returns true when the workspace has a role', async () => {
      prisma.workspaceRole.findFirst.mockResolvedValue({ id: 'workspace-role-id-1' });

      await expect(repository.existsInWorkspace(WORKSPACE_ID)).resolves.toBe(true);
      expect(prisma.workspaceRole.findFirst).toHaveBeenCalledWith({
        where: { workspaceId: WORKSPACE_ID },
        select: { id: true },
      });
    });

    it('returns false when the workspace has no roles', async () => {
      prisma.workspaceRole.findFirst.mockResolvedValue(null);

      await expect(repository.existsInWorkspace(WORKSPACE_ID)).resolves.toBe(false);
    });
  });

  it('createMany adds the workspace to every role and returns the count', async () => {
    const roles = [
      { name: 'Admin', description: null, permissions: [], isSystem: true },
      { name: 'Viewer', description: null, permissions: [], isSystem: true },
    ];
    prisma.workspaceRole.createMany.mockResolvedValue({ count: 2 });

    await expect(repository.createMany(WORKSPACE_ID, roles)).resolves.toBe(2);
    expect(prisma.workspaceRole.createMany).toHaveBeenCalledWith({
      data: roles.map((role) => ({ workspaceId: WORKSPACE_ID, ...role })),
    });
  });

  describe('findPage', () => {
    const base = { workspaceId: WORKSPACE_ID, page: 2, limit: 5, sortOrder: 'asc' as const };

    it('pages the roles of the workspace', async () => {
      const role = buildWorkspaceRole();
      prisma.workspaceRole.findMany.mockResolvedValue([role]);
      prisma.workspaceRole.count.mockResolvedValue(6);

      const result = await repository.findPage({ ...base, search: null });

      const where = { workspaceId: WORKSPACE_ID };
      expect(result).toEqual({ workspaceRoles: [role], total: 6 });
      expect(prisma.workspaceRole.findMany).toHaveBeenCalledWith({
        skip: 5,
        take: 5,
        where,
        orderBy: { createdAt: 'asc' },
      });
      expect(prisma.workspaceRole.count).toHaveBeenCalledWith({ where });
    });

    it.each([
      ['  adm ', { name: { contains: 'adm', mode: 'insensitive' } }],
      ['   ', {}],
    ])('filters by the trimmed role name, ignoring a blank one (%j)', async (search, filter) => {
      await repository.findPage({ ...base, search });

      expect(prisma.workspaceRole.count).toHaveBeenCalledWith({
        where: { workspaceId: WORKSPACE_ID, ...filter },
      });
    });
  });

  it('findById only matches roles of the workspace', async () => {
    await repository.findById(WORKSPACE_ID, 'role-1');

    expect(prisma.workspaceRole.findFirst).toHaveBeenCalledWith({
      where: { id: 'role-1', workspaceId: WORKSPACE_ID },
    });
  });

  it('countMembers counts the members that have the role', async () => {
    prisma.workspaceMember.count.mockResolvedValue(3);

    await expect(repository.countMembers('role-1')).resolves.toBe(3);
    expect(prisma.workspaceMember.count).toHaveBeenCalledWith({ where: { roleId: 'role-1' } });
  });

  it('create, update and delete write one role', async () => {
    const data = {
      workspaceId: WORKSPACE_ID,
      name: 'Lead',
      description: null,
      permissions: ['TASK_CREATE' as const],
    };

    await repository.create(data);
    await repository.update('role-1', { name: 'Boss' });
    await repository.delete('role-1');

    expect(prisma.workspaceRole.create).toHaveBeenCalledWith({ data });
    expect(prisma.workspaceRole.update).toHaveBeenCalledWith({
      where: { id: 'role-1' },
      data: { name: 'Boss' },
    });
    expect(prisma.workspaceRole.delete).toHaveBeenCalledWith({ where: { id: 'role-1' } });
  });
});
