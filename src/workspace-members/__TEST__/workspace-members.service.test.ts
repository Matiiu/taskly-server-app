import { ConflictException, NotFoundException } from '@nestjs/common';

import { WorkspaceMembersService } from '@/workspace-members/workspace-members.service';
import { createAppEventEmitterMock } from '@/common/testing/common/mocks/app-event-emitter.mock';
import { createPaginationMetaMock } from '@/common/testing/common/mocks/pagination.mock';
import { createAuthorizationServiceMock } from '@/common/testing/authorization/mocks/authorization-service.mock';
import { createTaskAssigneesServiceMock } from '@/common/testing/task-assignees/mocks/task-assignees-service.mock';
import { buildSafeUser } from '@/common/testing/users/factories/users.factory';
import { createUsersServiceMock } from '@/common/testing/users/mocks/users-service.mock';
import { buildWorkspace } from '@/common/testing/workspace/factories/workspace.factory';
import { createWorkspaceServiceMock } from '@/common/testing/workspace/mocks/workspace-service.mock';
import {
  buildMember,
  buildMemberType,
} from '@/common/testing/workspace-members/factories/workspace-members.factory';
import {
  buildWorkspaceRole,
  buildWorkspaceRoleType,
} from '@/common/testing/workspace-roles/factories/workspace-roles.factory';
import { createWorkspaceRolesServiceMock } from '@/common/testing/workspace-roles/mocks/workspace-roles-service.mock';
import { Prisma } from 'generated/prisma/client';

const OWNER_ID = 'user-id-1';
const MEMBER_ID = 'user-id-2';
const WORKSPACE_ID = 'workspace-id-1';

const createWorkspaceMembersRepositoryMock = () => ({
  findPage: jest.fn(),
  findByUser: jest.fn(),
  create: jest.fn(),
  delete: jest.fn(),
});

const SNAPSHOT = {
  workspace: { id: WORKSPACE_ID, name: 'My workspace' },
  member: buildMember().user,
  role: { id: 'workspace-role-id-1', name: 'Lead' },
};

describe('WorkspaceMembersService', () => {
  const tx = { name: 'tx' };
  let service: WorkspaceMembersService;
  let membersRepo: ReturnType<typeof createWorkspaceMembersRepositoryMock>;
  let workspaceService: ReturnType<typeof createWorkspaceServiceMock>;
  let workspaceRolesService: ReturnType<typeof createWorkspaceRolesServiceMock>;
  let usersService: ReturnType<typeof createUsersServiceMock>;
  let taskAssigneesService: ReturnType<typeof createTaskAssigneesServiceMock>;
  let authorizationService: ReturnType<typeof createAuthorizationServiceMock>;
  let eventEmitter: ReturnType<typeof createAppEventEmitterMock>;

  beforeEach(() => {
    membersRepo = createWorkspaceMembersRepositoryMock();
    workspaceService = createWorkspaceServiceMock();
    workspaceRolesService = createWorkspaceRolesServiceMock();
    usersService = createUsersServiceMock();
    taskAssigneesService = createTaskAssigneesServiceMock();
    authorizationService = createAuthorizationServiceMock();
    eventEmitter = createAppEventEmitterMock();
    const prisma = {
      $transaction: jest.fn((run: (client: typeof tx) => Promise<unknown>) => run(tx)),
    };

    workspaceService.findByIdOrThrow.mockResolvedValue(buildWorkspace({ ownerId: OWNER_ID }));
    workspaceRolesService.toWorkspaceRoleType.mockReturnValue(buildWorkspaceRoleType());

    service = new WorkspaceMembersService(
      membersRepo as never,
      workspaceService as never,
      workspaceRolesService as never,
      usersService as never,
      taskAssigneesService as never,
      authorizationService as never,
      eventEmitter as never,
      prisma as never,
    );
  });

  describe('findMany', () => {
    it('uses the default pagination and leaves out the email', async () => {
      membersRepo.findPage.mockResolvedValue({ members: [buildMember()], total: 1 });

      const result = await service.findMany(WORKSPACE_ID);

      expect(result).toEqual({ members: [buildMemberType()], meta: createPaginationMetaMock() });
      expect(result.members[0].user).not.toHaveProperty('email');
      expect(membersRepo.findPage).toHaveBeenCalledWith({
        workspaceId: WORKSPACE_ID,
        page: 1,
        limit: 10,
        sortOrder: 'asc',
        search: null,
        roleName: null,
      });
    });

    it('passes pagination and both filters through', async () => {
      membersRepo.findPage.mockResolvedValue({ members: [], total: 0 });

      await service.findMany(
        WORKSPACE_ID,
        { page: 2, limit: 5, sortOrder: 'desc' },
        'jane',
        'lead',
      );

      expect(membersRepo.findPage).toHaveBeenCalledWith({
        workspaceId: WORKSPACE_ID,
        page: 2,
        limit: 5,
        sortOrder: 'desc',
        search: 'jane',
        roleName: 'lead',
      });
    });
  });

  describe('add', () => {
    const role = buildWorkspaceRole();
    const input = { userId: MEMBER_ID, roleId: role.id };

    beforeEach(() => {
      workspaceRolesService.findInWorkspaceOrThrow.mockResolvedValue(role);
      usersService.findByIdOrThrow.mockResolvedValue(buildSafeUser({ id: MEMBER_ID }));
      membersRepo.create.mockResolvedValue(buildMember());
    });

    it('adds the user with the role, logs it and returns the member', async () => {
      await expect(service.add(OWNER_ID, WORKSPACE_ID, input)).resolves.toEqual(buildMemberType());

      expect(workspaceRolesService.findInWorkspaceOrThrow).toHaveBeenCalledWith(
        WORKSPACE_ID,
        role.id,
      );
      expect(authorizationService.assertCanGrant).toHaveBeenCalledWith(
        WORKSPACE_ID,
        OWNER_ID,
        role.permissions,
      );
      expect(membersRepo.create).toHaveBeenCalledWith({
        workspaceId: WORKSPACE_ID,
        userId: MEMBER_ID,
        roleId: role.id,
        invitedById: OWNER_ID,
      });
      expect(eventEmitter.emitAuditLog).toHaveBeenCalledWith({
        userId: OWNER_ID,
        action: 'ADD_WORKSPACE_MEMBER',
        entityId: WORKSPACE_ID,
        entity: 'WorkspaceMember',
        description: '@janesmith was added to workspace "My workspace" as "Lead"',
        after: SNAPSHOT,
      });
    });

    it('refuses to add the owner', async () => {
      await expect(
        service.add(OWNER_ID, WORKSPACE_ID, { ...input, userId: OWNER_ID }),
      ).rejects.toThrow(
        new ConflictException('The owner of the workspace cannot be added as a member'),
      );
      expect(membersRepo.create).not.toHaveBeenCalled();
    });

    it('does not add anyone with a role the actor cannot give', async () => {
      const forbidden = new Error('forbidden');
      authorizationService.assertCanGrant.mockRejectedValue(forbidden);

      await expect(service.add('user-id-3', WORKSPACE_ID, input)).rejects.toBe(forbidden);
      expect(membersRepo.create).not.toHaveBeenCalled();
    });

    it('throws ConflictException when the user is already a member', async () => {
      membersRepo.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: 'x' }),
      );

      await expect(service.add(OWNER_ID, WORKSPACE_ID, input)).rejects.toThrow(
        new ConflictException('User is already a member of this workspace'),
      );
      expect(eventEmitter.emitAuditLog).not.toHaveBeenCalled();
    });

    it('rethrows any other error', async () => {
      const boom = new Error('db down');
      membersRepo.create.mockRejectedValue(boom);

      await expect(service.add(OWNER_ID, WORKSPACE_ID, input)).rejects.toBe(boom);
    });
  });

  describe('remove', () => {
    it('removes the member and their assignments in one transaction, and logs both', async () => {
      membersRepo.findByUser.mockResolvedValue(buildMember());
      membersRepo.delete.mockResolvedValue(true);
      taskAssigneesService.removeAllInWorkspace.mockResolvedValue(['task-1']);

      await expect(service.remove(OWNER_ID, WORKSPACE_ID, MEMBER_ID)).resolves.toEqual(
        buildMemberType(),
      );

      expect(membersRepo.delete).toHaveBeenCalledWith(WORKSPACE_ID, MEMBER_ID, tx);
      expect(taskAssigneesService.removeAllInWorkspace).toHaveBeenCalledWith(
        WORKSPACE_ID,
        MEMBER_ID,
        tx,
      );
      expect(eventEmitter.emitAuditLog).toHaveBeenCalledWith({
        userId: OWNER_ID,
        action: 'REMOVE_WORKSPACE_MEMBER',
        entityId: WORKSPACE_ID,
        entity: 'WorkspaceMember',
        description: '@janesmith was removed from workspace "My workspace"',
        before: { ...SNAPSHOT, unassignedTaskIds: ['task-1'] },
      });
    });

    it('throws NotFoundException when the user is not a member', async () => {
      membersRepo.findByUser.mockResolvedValue(null);

      await expect(service.remove(OWNER_ID, WORKSPACE_ID, MEMBER_ID)).rejects.toThrow(
        new NotFoundException('Workspace member not found'),
      );
      expect(membersRepo.delete).not.toHaveBeenCalled();
    });

    it('stops without unassigning or logging when another request removed them first', async () => {
      membersRepo.findByUser.mockResolvedValue(buildMember());
      membersRepo.delete.mockResolvedValue(false);

      await expect(service.remove(OWNER_ID, WORKSPACE_ID, MEMBER_ID)).rejects.toThrow(
        NotFoundException,
      );
      expect(taskAssigneesService.removeAllInWorkspace).not.toHaveBeenCalled();
      expect(eventEmitter.emitAuditLog).not.toHaveBeenCalled();
    });
  });

  it('leave removes the user themself and logs that they left', async () => {
    membersRepo.findByUser.mockResolvedValue(buildMember());
    membersRepo.delete.mockResolvedValue(true);
    taskAssigneesService.removeAllInWorkspace.mockResolvedValue([]);

    await expect(service.leave(MEMBER_ID, WORKSPACE_ID)).resolves.toEqual(buildMemberType());

    expect(membersRepo.delete).toHaveBeenCalledWith(WORKSPACE_ID, MEMBER_ID, tx);
    expect(eventEmitter.emitAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: MEMBER_ID,
        description: '@janesmith left workspace "My workspace"',
      }),
    );
  });
});
