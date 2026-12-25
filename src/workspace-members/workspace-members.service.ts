import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import { AuthorizationService } from '@/authorization/authorization.service';
import { LIMIT_DEFAULT, PAGE_DEFAULT } from '@/common/constants/pagination.constants';
import { PaginationArgsInput } from '@/common/dto/pagination-args.input';
import { AppEventEmitterService } from '@/common/event-emitter.service';
import { paginationMeta } from '@/common/utils/pagination.util';
import { isUniqueViolation } from '@/prisma/prisma.errors';
import { PrismaService } from '@/prisma/prisma.service';
import { TaskAssigneesService } from '@/task-assignees/task-assignees.service';
import { UsersService } from '@/users/users.service';
import { toPublicUserType } from '@/users/utils/public-user.util';
import { AddWorkspaceMemberInput } from '@/workspace-members/dto/add-workspace-member.input';
import { PaginatedWorkspaceMembersType } from '@/workspace-members/entities/paginated-workspace-members.type';
import { WorkspaceMemberType } from '@/workspace-members/entities/workspace-member.type';
import {
  WorkspaceMembersRepository,
  type CreateWorkspaceMemberData,
  type MemberWithRelations,
} from '@/workspace-members/workspace-members.repository';
import { WorkspaceRolesService } from '@/workspace-roles/workspace-roles.service';
import { WorkspaceService } from '@/workspace/workspace.service';
import type { User, Workspace } from 'generated/prisma/client';

@Injectable()
export class WorkspaceMembersService {
  constructor(
    private readonly membersRepo: WorkspaceMembersRepository,
    private readonly workspaceService: WorkspaceService,
    private readonly workspaceRolesService: WorkspaceRolesService,
    private readonly usersService: UsersService,
    private readonly taskAssigneesService: TaskAssigneesService,
    private readonly authorizationService: AuthorizationService,
    private readonly eventEmitter: AppEventEmitterService,
    private readonly prisma: PrismaService,
  ) {}

  async findMany(
    workspaceId: Workspace['id'],
    { limit = LIMIT_DEFAULT, page = PAGE_DEFAULT, sortOrder = 'asc' }: PaginationArgsInput = {},
    search: string | null = null,
    roleName: string | null = null,
  ): Promise<PaginatedWorkspaceMembersType> {
    const { members, total } = await this.membersRepo.findPage({
      workspaceId,
      page,
      limit,
      sortOrder,
      search,
      roleName,
    });

    return {
      members: members.map((member) => this.toMemberType(member)),
      meta: paginationMeta(total, page, limit),
    };
  }

  /** Adds the user right away, without asking them: they can leave with `leave`. */
  async add(
    actorId: User['id'],
    workspaceId: Workspace['id'],
    { userId, roleId }: AddWorkspaceMemberInput,
  ): Promise<WorkspaceMemberType> {
    const workspace = await this.workspaceService.findByIdOrThrow(workspaceId);
    if (workspace.ownerId === userId) {
      throw new ConflictException('The owner of the workspace cannot be added as a member');
    }

    const role = await this.workspaceRolesService.findInWorkspaceOrThrow(workspaceId, roleId);
    await this.authorizationService.assertCanGrant(workspaceId, actorId, role.permissions);
    const user = await this.usersService.findByIdOrThrow(userId);

    const member = await this.saveOrConflict({
      workspaceId,
      userId: user.id,
      roleId: role.id,
      invitedById: actorId,
    });

    this.eventEmitter.emitAuditLog({
      userId: actorId,
      action: 'ADD_WORKSPACE_MEMBER',
      entityId: workspaceId,
      entity: 'WorkspaceMember',
      description: `${member.user.code} was added to workspace "${workspace.name}" as "${role.name}"`,
      after: this.toSnapshot(workspace, member),
    });

    return this.toMemberType(member);
  }

  async remove(
    actorId: User['id'],
    workspaceId: Workspace['id'],
    userId: User['id'],
  ): Promise<WorkspaceMemberType> {
    const workspace = await this.workspaceService.findByIdOrThrow(workspaceId);
    const member = await this.membersRepo.findByUser(workspaceId, userId);
    if (!member) throw new NotFoundException('Workspace member not found');

    // An assignee can view a task without being a member, so the assignments have to go too
    const unassignedTaskIds = await this.prisma.$transaction(async (tx) => {
      const removed = await this.membersRepo.delete(workspaceId, userId, tx);
      if (!removed) throw new NotFoundException('Workspace member not found');

      return this.taskAssigneesService.removeAllInWorkspace(workspaceId, userId, tx);
    });

    this.eventEmitter.emitAuditLog({
      userId: actorId,
      action: 'REMOVE_WORKSPACE_MEMBER',
      entityId: workspaceId,
      entity: 'WorkspaceMember',
      description:
        actorId === userId
          ? `${member.user.code} left workspace "${workspace.name}"`
          : `${member.user.code} was removed from workspace "${workspace.name}"`,
      before: { ...this.toSnapshot(workspace, member), unassignedTaskIds },
    });

    return this.toMemberType(member);
  }

  leave(userId: User['id'], workspaceId: Workspace['id']): Promise<WorkspaceMemberType> {
    return this.remove(userId, workspaceId, userId);
  }

  private async saveOrConflict(data: CreateWorkspaceMemberData): Promise<MemberWithRelations> {
    try {
      return await this.membersRepo.create(data);
    } catch (e) {
      if (isUniqueViolation(e)) {
        throw new ConflictException('User is already a member of this workspace');
      }
      throw e;
    }
  }

  private toMemberType({ user, role, joinedAt }: MemberWithRelations): WorkspaceMemberType {
    return {
      user: toPublicUserType(user),
      role: this.workspaceRolesService.toWorkspaceRoleType(role),
      joinedAt,
    };
  }

  private toSnapshot(workspace: Workspace, { user, role }: MemberWithRelations) {
    return {
      workspace: { id: workspace.id, name: workspace.name },
      member: user,
      role: { id: role.id, name: role.name },
    };
  }
}
