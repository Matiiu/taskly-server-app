import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';

import { WorkspaceRolesService } from '@/workspace-roles/workspace-roles.service';
import { DEFAULT_WORKSPACE_ROLES } from '@/workspace-roles/constants/workspace-role.constants';
import { createAppEventEmitterMock } from '@/common/testing/common/mocks/app-event-emitter.mock';
import { createPaginationMetaMock } from '@/common/testing/common/mocks/pagination.mock';
import { createAuthorizationServiceMock } from '@/common/testing/authorization/mocks/authorization-service.mock';
import {
  buildWorkspaceRole,
  buildWorkspaceRoleType,
} from '@/common/testing/workspace-roles/factories/workspace-roles.factory';
import { Prisma } from 'generated/prisma/client';

const WORKSPACE_ID = 'workspace-id-1';
const USER_ID = 'user-id-1';
const ROLE_ID = 'workspace-role-id-1';

const createWorkspaceRolesRepositoryMock = () => ({
  existsInWorkspace: jest.fn(),
  createMany: jest.fn(),
  findPage: jest.fn(),
  findById: jest.fn(),
  countMembers: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
});

const uniqueViolation = () =>
  new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: 'x' });

const toSnapshot = ({ name, description, permissions } = buildWorkspaceRole()) => ({
  name,
  description,
  permissions,
});

describe('WorkspaceRolesService', () => {
  let service: WorkspaceRolesService;
  let workspaceRolesRepo: ReturnType<typeof createWorkspaceRolesRepositoryMock>;
  let authorizationService: ReturnType<typeof createAuthorizationServiceMock>;
  let eventEmitter: ReturnType<typeof createAppEventEmitterMock>;

  beforeEach(() => {
    workspaceRolesRepo = createWorkspaceRolesRepositoryMock();
    authorizationService = createAuthorizationServiceMock();
    eventEmitter = createAppEventEmitterMock();
    service = new WorkspaceRolesService(
      workspaceRolesRepo as never,
      authorizationService as never,
      eventEmitter as never,
    );
  });

  describe('createDefaultWorkspaceRoles', () => {
    it('does nothing and returns false when the workspace already has roles', async () => {
      workspaceRolesRepo.existsInWorkspace.mockResolvedValue(true);

      await expect(service.createDefaultWorkspaceRoles(WORKSPACE_ID)).resolves.toBe(false);
      expect(workspaceRolesRepo.createMany).not.toHaveBeenCalled();
    });

    it('seeds the default roles as system roles and returns true when all were created', async () => {
      workspaceRolesRepo.existsInWorkspace.mockResolvedValue(false);
      workspaceRolesRepo.createMany.mockResolvedValue(DEFAULT_WORKSPACE_ROLES.length);

      await expect(service.createDefaultWorkspaceRoles(WORKSPACE_ID)).resolves.toBe(true);
      expect(workspaceRolesRepo.createMany).toHaveBeenCalledWith(
        WORKSPACE_ID,
        DEFAULT_WORKSPACE_ROLES.map(({ name, description, permissions }) => ({
          name,
          description,
          permissions: [...permissions],
          isSystem: true,
        })),
      );
    });

    it('returns false when not every default role was created', async () => {
      workspaceRolesRepo.existsInWorkspace.mockResolvedValue(false);
      workspaceRolesRepo.createMany.mockResolvedValue(DEFAULT_WORKSPACE_ROLES.length - 1);

      await expect(service.createDefaultWorkspaceRoles(WORKSPACE_ID)).resolves.toBe(false);
    });

    it('lets only the default Admin role see the workspace history', () => {
      const names = DEFAULT_WORKSPACE_ROLES.filter(({ permissions }) =>
        (permissions as readonly string[]).includes('VIEW_WORKSPACE_HISTORY'),
      ).map(({ name }) => name);

      expect(names).toEqual(['Admin']);
    });
  });

  describe('findMany', () => {
    it('uses the default pagination and hides the workspace of each role', async () => {
      workspaceRolesRepo.findPage.mockResolvedValue({
        workspaceRoles: [buildWorkspaceRole()],
        total: 1,
      });

      await expect(service.findMany(WORKSPACE_ID)).resolves.toEqual({
        workspaceRoles: [buildWorkspaceRoleType()],
        meta: createPaginationMetaMock(),
      });
      expect(workspaceRolesRepo.findPage).toHaveBeenCalledWith({
        workspaceId: WORKSPACE_ID,
        page: 1,
        limit: 10,
        sortOrder: 'asc',
        search: null,
      });
    });

    it('passes pagination and search through', async () => {
      workspaceRolesRepo.findPage.mockResolvedValue({ workspaceRoles: [], total: 0 });

      await service.findMany(WORKSPACE_ID, { page: 2, limit: 5, sortOrder: 'desc' }, 'adm');

      expect(workspaceRolesRepo.findPage).toHaveBeenCalledWith({
        workspaceId: WORKSPACE_ID,
        page: 2,
        limit: 5,
        sortOrder: 'desc',
        search: 'adm',
      });
    });
  });

  describe('findOne', () => {
    it('returns the role of the workspace', async () => {
      workspaceRolesRepo.findById.mockResolvedValue(buildWorkspaceRole());

      await expect(service.findOne(WORKSPACE_ID, ROLE_ID)).resolves.toEqual(
        buildWorkspaceRoleType(),
      );
      expect(workspaceRolesRepo.findById).toHaveBeenCalledWith(WORKSPACE_ID, ROLE_ID);
    });

    it('throws NotFoundException when the workspace does not have the role', async () => {
      workspaceRolesRepo.findById.mockResolvedValue(null);

      await expect(service.findOne(WORKSPACE_ID, ROLE_ID)).rejects.toThrow(
        new NotFoundException('Workspace role not found'),
      );
    });
  });

  describe('create', () => {
    const input = { name: 'Lead', permissions: ['TASK_CREATE' as const] };

    it('creates the role, logs it and returns it', async () => {
      const role = buildWorkspaceRole({ description: null });
      workspaceRolesRepo.create.mockResolvedValue(role);

      await expect(service.create(WORKSPACE_ID, USER_ID, input)).resolves.toEqual(
        buildWorkspaceRoleType({ description: null }),
      );
      expect(authorizationService.assertCanGrant).toHaveBeenCalledWith(
        WORKSPACE_ID,
        USER_ID,
        input.permissions,
      );
      expect(workspaceRolesRepo.create).toHaveBeenCalledWith({
        workspaceId: WORKSPACE_ID,
        description: null,
        ...input,
      });
      expect(eventEmitter.emitAuditLog).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: USER_ID,
          action: 'CREATE_WORKSPACE_ROLE',
          workspaceId: WORKSPACE_ID,
          entityId: ROLE_ID,
          entity: 'WorkspaceRole',
          after: toSnapshot(role),
        }),
      );
    });

    it('does not save a role with permissions the user cannot give', async () => {
      const forbidden = new Error('forbidden');
      authorizationService.assertCanGrant.mockRejectedValue(forbidden);

      await expect(service.create(WORKSPACE_ID, USER_ID, input)).rejects.toBe(forbidden);
      expect(workspaceRolesRepo.create).not.toHaveBeenCalled();
    });

    it('throws ConflictException when the name already exists', async () => {
      workspaceRolesRepo.create.mockRejectedValue(uniqueViolation());

      await expect(service.create(WORKSPACE_ID, USER_ID, input)).rejects.toThrow(
        new ConflictException('Workspace role Lead already exists'),
      );
      expect(eventEmitter.emitAuditLog).not.toHaveBeenCalled();
    });

    it('rethrows any other error', async () => {
      const boom = new Error('db down');
      workspaceRolesRepo.create.mockRejectedValue(boom);

      await expect(service.create(WORKSPACE_ID, USER_ID, input)).rejects.toBe(boom);
    });
  });

  describe('update', () => {
    it('updates the role and logs it before and after', async () => {
      const updated = buildWorkspaceRole({ name: 'Boss' });
      workspaceRolesRepo.findById.mockResolvedValue(buildWorkspaceRole());
      workspaceRolesRepo.update.mockResolvedValue(updated);

      await expect(
        service.update(WORKSPACE_ID, USER_ID, ROLE_ID, { name: 'Boss' }),
      ).resolves.toEqual(buildWorkspaceRoleType({ name: 'Boss' }));
      expect(workspaceRolesRepo.update).toHaveBeenCalledWith(ROLE_ID, { name: 'Boss' });
      expect(eventEmitter.emitAuditLog).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'UPDATE_WORKSPACE_ROLE',
          workspaceId: WORKSPACE_ID,
          before: toSnapshot(),
          after: toSnapshot(updated),
        }),
      );
    });

    it('checks both the current and the new permissions, without repeating them', async () => {
      const role = buildWorkspaceRole({ permissions: ['TASK_CREATE', 'TASK_DELETE'] });
      workspaceRolesRepo.findById.mockResolvedValue(role);
      workspaceRolesRepo.update.mockResolvedValue(role);

      await service.update(WORKSPACE_ID, USER_ID, ROLE_ID, {
        permissions: ['TASK_CREATE', 'ROLE_MANAGE'],
      });

      expect(authorizationService.assertCanGrant).toHaveBeenCalledWith(WORKSPACE_ID, USER_ID, [
        'TASK_CREATE',
        'TASK_DELETE',
        'ROLE_MANAGE',
      ]);
    });

    it('does not save when the user cannot give those permissions', async () => {
      const forbidden = new Error('forbidden');
      workspaceRolesRepo.findById.mockResolvedValue(buildWorkspaceRole());
      authorizationService.assertCanGrant.mockRejectedValue(forbidden);

      await expect(service.update(WORKSPACE_ID, USER_ID, ROLE_ID, {})).rejects.toBe(forbidden);
      expect(workspaceRolesRepo.update).not.toHaveBeenCalled();
    });

    it('throws ConflictException when the new name already exists', async () => {
      workspaceRolesRepo.findById.mockResolvedValue(buildWorkspaceRole());
      workspaceRolesRepo.update.mockRejectedValue(uniqueViolation());

      await expect(
        service.update(WORKSPACE_ID, USER_ID, ROLE_ID, { name: 'Admin' }),
      ).rejects.toThrow(new ConflictException('Workspace role Admin already exists'));
    });

    it('refuses to change a system role', async () => {
      workspaceRolesRepo.findById.mockResolvedValue(buildWorkspaceRole({ isSystem: true }));

      await expect(
        service.update(WORKSPACE_ID, USER_ID, ROLE_ID, { name: 'Boss' }),
      ).rejects.toThrow(new BadRequestException('System workspace roles cannot be modified'));
      expect(workspaceRolesRepo.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('deletes a role nobody has and logs it', async () => {
      workspaceRolesRepo.findById.mockResolvedValue(buildWorkspaceRole());
      workspaceRolesRepo.countMembers.mockResolvedValue(0);
      workspaceRolesRepo.delete.mockResolvedValue(buildWorkspaceRole());

      await expect(service.remove(WORKSPACE_ID, USER_ID, ROLE_ID)).resolves.toEqual(
        buildWorkspaceRoleType(),
      );
      expect(workspaceRolesRepo.delete).toHaveBeenCalledWith(ROLE_ID);
      expect(eventEmitter.emitAuditLog).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'DELETE_WORKSPACE_ROLE',
          workspaceId: WORKSPACE_ID,
          before: toSnapshot(),
        }),
      );
    });

    it('throws ConflictException while a member has the role', async () => {
      workspaceRolesRepo.findById.mockResolvedValue(buildWorkspaceRole());
      workspaceRolesRepo.countMembers.mockResolvedValue(1);

      await expect(service.remove(WORKSPACE_ID, USER_ID, ROLE_ID)).rejects.toThrow(
        ConflictException,
      );
      expect(workspaceRolesRepo.delete).not.toHaveBeenCalled();
    });

    it('refuses to delete a system role', async () => {
      workspaceRolesRepo.findById.mockResolvedValue(buildWorkspaceRole({ isSystem: true }));

      await expect(service.remove(WORKSPACE_ID, USER_ID, ROLE_ID)).rejects.toThrow(
        BadRequestException,
      );
      expect(workspaceRolesRepo.delete).not.toHaveBeenCalled();
    });
  });
});
