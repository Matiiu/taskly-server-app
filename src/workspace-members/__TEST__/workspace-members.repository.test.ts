import { WorkspaceMembersRepository } from '@/workspace-members/workspace-members.repository';
import { createPrismaMock } from '@/common/testing/prisma/mocks/prisma.mock';
import { buildMember } from '@/common/testing/workspace-members/factories/workspace-members.factory';

const WORKSPACE_ID = 'workspace-id-1';
const USER_ID = 'user-id-2';

// Written out on purpose: adding a private field such as the email must fail here
const MEMBER_SELECT = {
  joinedAt: true,
  role: {
    select: {
      id: true,
      name: true,
      description: true,
      permissions: true,
      isSystem: true,
      createdAt: true,
      updatedAt: true,
    },
  },
  user: {
    select: {
      id: true,
      code: true,
      name: true,
      firstSurname: true,
      secondSurname: true,
    },
  },
};

describe('WorkspaceMembersRepository', () => {
  let repository: WorkspaceMembersRepository;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(() => {
    prisma = createPrismaMock();
    repository = new WorkspaceMembersRepository(prisma as never);
  });

  describe('findPage', () => {
    const base = {
      workspaceId: WORKSPACE_ID,
      page: 2,
      limit: 5,
      sortOrder: 'asc' as const,
      search: null,
      roleName: null,
    };

    it('pages the active members, sorted by name with the id as tiebreaker', async () => {
      const member = buildMember();
      prisma.workspaceMember.findMany.mockResolvedValue([member]);
      prisma.workspaceMember.count.mockResolvedValue(6);

      await expect(repository.findPage(base)).resolves.toEqual({ members: [member], total: 6 });

      const where = { workspaceId: WORKSPACE_ID, user: { active: true } };
      expect(prisma.workspaceMember.findMany).toHaveBeenCalledWith({
        where,
        select: MEMBER_SELECT,
        orderBy: [{ user: { name: 'asc' } }, { user: { firstSurname: 'asc' } }, { userId: 'asc' }],
        skip: 5,
        take: 5,
      });
      expect(prisma.workspaceMember.count).toHaveBeenCalledWith({ where });
    });

    it('searches people by name, surnames or code, but not by email', async () => {
      await repository.findPage({ ...base, search: ' jane ' });

      const contains = { contains: 'jane', mode: 'insensitive' };
      expect(prisma.workspaceMember.count).toHaveBeenCalledWith({
        where: {
          workspaceId: WORKSPACE_ID,
          user: {
            active: true,
            OR: [
              { name: contains },
              { firstSurname: contains },
              { secondSurname: contains },
              { code: contains },
            ],
          },
        },
      });
    });

    it('filters by the trimmed role name', async () => {
      await repository.findPage({ ...base, roleName: ' view ' });

      expect(prisma.workspaceMember.count).toHaveBeenCalledWith({
        where: {
          workspaceId: WORKSPACE_ID,
          role: { name: { contains: 'view', mode: 'insensitive' } },
          user: { active: true },
        },
      });
    });
  });

  it('findByUser uses the (workspaceId, userId) key', async () => {
    await repository.findByUser(WORKSPACE_ID, USER_ID);

    expect(prisma.workspaceMember.findUnique).toHaveBeenCalledWith({
      where: { workspaceId_userId: { workspaceId: WORKSPACE_ID, userId: USER_ID } },
      select: MEMBER_SELECT,
    });
  });

  it('create saves the member and returns it with its relations', async () => {
    const data = {
      workspaceId: WORKSPACE_ID,
      userId: USER_ID,
      roleId: 'role-1',
      invitedById: 'user-id-1',
    };

    await repository.create(data);

    expect(prisma.workspaceMember.create).toHaveBeenCalledWith({ data, select: MEMBER_SELECT });
  });

  it.each([
    [1, true],
    [0, false],
  ])('delete with %i rows removed returns %s', async (count, expected) => {
    prisma.workspaceMember.deleteMany.mockResolvedValue({ count });

    await expect(repository.delete(WORKSPACE_ID, USER_ID)).resolves.toBe(expected);
    expect(prisma.workspaceMember.deleteMany).toHaveBeenCalledWith({
      where: { workspaceId: WORKSPACE_ID, userId: USER_ID },
    });
  });
});
