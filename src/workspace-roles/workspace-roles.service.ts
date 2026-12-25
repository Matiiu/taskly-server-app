import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { AuthorizationService } from '@/authorization/authorization.service';
import { AppEventEmitterService } from '@/common/event-emitter.service';
import { PAGE_DEFAULT, LIMIT_DEFAULT } from '@/common/constants/pagination.constants';
import { changedFields } from '@/common/utils/changes.util';
import { paginationMeta } from '@/common/utils/pagination.util';
import { PaginationArgsInput } from '@/common/dto/pagination-args.input';
import type { WorkspaceRoleSnapshot } from '@/common/types/audit-payload.types';
import { isUniqueViolation } from '@/prisma/prisma.errors';
import { WorkspaceRolesRepository } from '@/workspace-roles/workspace-roles.repository';
import { CreateWorkspaceRoleInput } from '@/workspace-roles/dto/create-workspace-role.input';
import { UpdateWorkspaceRoleInput } from '@/workspace-roles/dto/update-workspace-role.input';
import { WorkspaceRoleType } from '@/workspace-roles/entities/workspace-role.type';
import { PaginatedWorkspaceRolesType } from '@/workspace-roles/entities/paginated-workspace-roles.type';
import type { WorkspaceRole, User, Workspace } from 'generated/prisma/client';
import { DEFAULT_WORKSPACE_ROLES } from '@/workspace-roles/constants/workspace-role.constants';

@Injectable()
export class WorkspaceRolesService {
  constructor(
    private readonly workspaceRolesRepo: WorkspaceRolesRepository,
    private readonly authorizationService: AuthorizationService,
    private readonly eventEmitter: AppEventEmitterService,
  ) {}

  /** Seeds the default workspace roles of a new workspace. Returns false if it already has roles. */
  async createDefaultWorkspaceRoles(workspaceId: Workspace['id']): Promise<boolean> {
    if (await this.workspaceRolesRepo.existsInWorkspace(workspaceId)) return false;

    const created = await this.workspaceRolesRepo.createMany(
      workspaceId,
      DEFAULT_WORKSPACE_ROLES.map(({ name, description, permissions }) => ({
        name,
        description,
        permissions: [...permissions],
        isSystem: true,
      })),
    );

    return created === DEFAULT_WORKSPACE_ROLES.length;
  }

  async findMany(
    workspaceId: Workspace['id'],
    { limit = LIMIT_DEFAULT, page = PAGE_DEFAULT, sortOrder = 'asc' }: PaginationArgsInput = {},
    search: string | null = null,
  ): Promise<PaginatedWorkspaceRolesType> {
    const { workspaceRoles, total } = await this.workspaceRolesRepo.findPage({
      workspaceId,
      page,
      limit,
      sortOrder,
      search,
    });

    return {
      workspaceRoles: workspaceRoles.map((workspaceRole) =>
        this.toWorkspaceRoleType(workspaceRole),
      ),
      meta: paginationMeta(total, page, limit),
    };
  }

  async findOne(workspaceId: Workspace['id'], id: WorkspaceRole['id']): Promise<WorkspaceRoleType> {
    return this.toWorkspaceRoleType(await this.findInWorkspaceOrThrow(workspaceId, id));
  }

  async create(
    workspaceId: Workspace['id'],
    userId: User['id'],
    { name, description = null, permissions }: CreateWorkspaceRoleInput,
  ): Promise<WorkspaceRoleType> {
    await this.authorizationService.assertCanGrant(workspaceId, userId, permissions);

    const workspaceRole = await this.withUniqueName(name, () =>
      this.workspaceRolesRepo.create({ workspaceId, name, description, permissions }),
    );

    this.eventEmitter.emitAuditLog({
      userId,
      action: 'CREATE_WORKSPACE_ROLE',
      workspaceId,
      entityId: workspaceRole.id,
      entity: 'WorkspaceRole',
      description: `Workspace role "${workspaceRole.name}" was created`,
      after: this.toSnapshot(workspaceRole),
    });

    return this.toWorkspaceRoleType(workspaceRole);
  }

  async update(
    workspaceId: Workspace['id'],
    userId: User['id'],
    id: WorkspaceRole['id'],
    input: UpdateWorkspaceRoleInput,
  ): Promise<WorkspaceRoleType> {
    const existingWorkspaceRole = await this.findEditableOrThrow(workspaceId, id);
    // Both sets: a role stronger than the user's own is not theirs to edit either
    await this.authorizationService.assertCanGrant(workspaceId, userId, [
      ...new Set([...existingWorkspaceRole.permissions, ...(input.permissions ?? [])]),
    ]);

    const updatedWorkspaceRole = await this.withUniqueName(input.name, () =>
      this.workspaceRolesRepo.update(id, input),
    );

    const before = this.toSnapshot(existingWorkspaceRole);
    const after = this.toSnapshot(updatedWorkspaceRole);
    this.eventEmitter.emitAuditLog({
      userId,
      action: 'UPDATE_WORKSPACE_ROLE',
      workspaceId,
      entityId: updatedWorkspaceRole.id,
      entity: 'WorkspaceRole',
      description: `Workspace role "${existingWorkspaceRole.name}" was updated: ${changedFields(before, after).join(', ')}`,
      before,
      after,
    });

    return this.toWorkspaceRoleType(updatedWorkspaceRole);
  }

  async remove(
    workspaceId: Workspace['id'],
    userId: User['id'],
    id: WorkspaceRole['id'],
  ): Promise<WorkspaceRoleType> {
    await this.findEditableOrThrow(workspaceId, id);

    if ((await this.workspaceRolesRepo.countMembers(id)) > 0) {
      throw new ConflictException('Workspace role is assigned to members and cannot be removed');
    }

    const removedWorkspaceRole = await this.workspaceRolesRepo.delete(id);

    this.eventEmitter.emitAuditLog({
      userId,
      action: 'DELETE_WORKSPACE_ROLE',
      workspaceId,
      entityId: removedWorkspaceRole.id,
      entity: 'WorkspaceRole',
      description: `Workspace role "${removedWorkspaceRole.name}" was deleted`,
      before: this.toSnapshot(removedWorkspaceRole),
    });

    return this.toWorkspaceRoleType(removedWorkspaceRole);
  }

  /** 404 when the workspace role does not exist or belongs to another workspace. */
  async findInWorkspaceOrThrow(
    workspaceId: Workspace['id'],
    id: WorkspaceRole['id'],
  ): Promise<WorkspaceRole> {
    const workspaceRole = await this.workspaceRolesRepo.findById(workspaceId, id);

    if (!workspaceRole) {
      throw new NotFoundException('Workspace role not found');
    }

    return workspaceRole;
  }

  private toWorkspaceRoleType({
    id,
    name,
    description,
    permissions,
    isSystem,
    createdAt,
    updatedAt,
  }: WorkspaceRole): WorkspaceRoleType {
    return { id, name, description, permissions, isSystem, createdAt, updatedAt };
  }

  /** System roles are seeded with the workspace and cannot be edited or deleted. */
  private async findEditableOrThrow(
    workspaceId: Workspace['id'],
    id: WorkspaceRole['id'],
  ): Promise<WorkspaceRole> {
    const workspaceRole = await this.findInWorkspaceOrThrow(workspaceId, id);

    if (workspaceRole.isSystem) {
      throw new BadRequestException('System workspace roles cannot be modified');
    }

    return workspaceRole;
  }

  /** Runs a write and maps the (workspaceId, name) unique violation to a 409. */
  private async withUniqueName(
    name: WorkspaceRole['name'] | undefined,
    write: () => Promise<WorkspaceRole>,
  ): Promise<WorkspaceRole> {
    try {
      return await write();
    } catch (e) {
      if (isUniqueViolation(e))
        throw new ConflictException(`Workspace role ${name} already exists`);
      throw e;
    }
  }

  private toSnapshot({ name, description, permissions }: WorkspaceRole): WorkspaceRoleSnapshot {
    return { name, description, permissions };
  }
}
