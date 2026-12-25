import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '@/login/guards/jwt-auth.guard';
import { CurrentUser } from '@/login/decorators/current-user.decorator';
import { Can } from '@/authorization/decorators/can.decorator';
import { PolicyGuard } from '@/authorization/guards/policy.guard';
import { PaginationArgsInput } from '@/common/dto/pagination-args.input';
import { MutationPayload } from '@/common/entities/mutation-payload.factory';
import { WorkspaceRolesService } from '@/workspace-roles/workspace-roles.service';
import { CreateWorkspaceRoleInput } from '@/workspace-roles/dto/create-workspace-role.input';
import { UpdateWorkspaceRoleInput } from '@/workspace-roles/dto/update-workspace-role.input';
import { WorkspaceRoleType } from '@/workspace-roles/entities/workspace-role.type';
import { PaginatedWorkspaceRolesType } from '@/workspace-roles/entities/paginated-workspace-roles.type';
import { WORKSPACE_ROLE_MESSAGES } from '@/workspace-roles/constants/workspace-roles-messages.constants';
import type { WorkspaceRole, User, Workspace } from 'generated/prisma/client';

const CreateWorkspaceRolePayload = MutationPayload('CreateWorkspaceRolePayload', {
  workspaceRole: WorkspaceRoleType,
});
const UpdateWorkspaceRolePayload = MutationPayload('UpdateWorkspaceRolePayload', {
  workspaceRole: WorkspaceRoleType,
});
const RemoveWorkspaceRolePayload = MutationPayload('RemoveWorkspaceRolePayload', {
  workspaceRole: WorkspaceRoleType,
});

// PolicyGuard checks the user against `workspaceId`; the service then only touches roles of that workspace.
@Resolver()
@UseGuards(JwtAuthGuard)
export class WorkspaceRolesResolver {
  constructor(private readonly workspaceRolesService: WorkspaceRolesService) {}

  @Query(() => PaginatedWorkspaceRolesType, { name: 'workspaceRoles' })
  @Can('workspaceRole.view')
  @UseGuards(PolicyGuard)
  findMany(
    @Args('workspaceId', { type: () => ID }) workspaceId: Workspace['id'],
    @Args('pagination', { type: () => PaginationArgsInput, nullable: true })
    pagination?: PaginationArgsInput,
    @Args('search', { type: () => String, nullable: true }) search?: string | null,
  ): Promise<PaginatedWorkspaceRolesType> {
    return this.workspaceRolesService.findMany(workspaceId, pagination, search ?? null);
  }

  @Query(() => WorkspaceRoleType, { name: 'workspaceRole' })
  @Can('workspaceRole.view')
  @UseGuards(PolicyGuard)
  findOne(
    @Args('workspaceId', { type: () => ID }) workspaceId: Workspace['id'],
    @Args('id', { type: () => ID }) id: WorkspaceRole['id'],
  ): Promise<WorkspaceRoleType> {
    return this.workspaceRolesService.findOne(workspaceId, id);
  }

  @Mutation(() => CreateWorkspaceRolePayload, { name: 'createWorkspaceRole' })
  @Can('workspaceRole.manage')
  @UseGuards(PolicyGuard)
  async create(
    @CurrentUser('id') userId: User['id'],
    @Args('workspaceId', { type: () => ID }) workspaceId: Workspace['id'],
    @Args('input') input: CreateWorkspaceRoleInput,
  ): Promise<InstanceType<typeof CreateWorkspaceRolePayload>> {
    const workspaceRole = await this.workspaceRolesService.create(workspaceId, userId, input);
    return { message: WORKSPACE_ROLE_MESSAGES.CREATED(workspaceRole.name), workspaceRole };
  }

  @Mutation(() => UpdateWorkspaceRolePayload, { name: 'updateWorkspaceRole' })
  @Can('workspaceRole.manage')
  @UseGuards(PolicyGuard)
  async update(
    @CurrentUser('id') userId: User['id'],
    @Args('workspaceId', { type: () => ID }) workspaceId: Workspace['id'],
    @Args('id', { type: () => ID }) id: WorkspaceRole['id'],
    @Args('input') input: UpdateWorkspaceRoleInput,
  ): Promise<InstanceType<typeof UpdateWorkspaceRolePayload>> {
    const workspaceRole = await this.workspaceRolesService.update(workspaceId, userId, id, input);
    return { message: WORKSPACE_ROLE_MESSAGES.UPDATED(workspaceRole.name), workspaceRole };
  }

  @Mutation(() => RemoveWorkspaceRolePayload, { name: 'removeWorkspaceRole' })
  @Can('workspaceRole.manage')
  @UseGuards(PolicyGuard)
  async remove(
    @CurrentUser('id') userId: User['id'],
    @Args('workspaceId', { type: () => ID }) workspaceId: Workspace['id'],
    @Args('id', { type: () => ID }) id: WorkspaceRole['id'],
  ): Promise<InstanceType<typeof RemoveWorkspaceRolePayload>> {
    const workspaceRole = await this.workspaceRolesService.remove(workspaceId, userId, id);
    return { message: WORKSPACE_ROLE_MESSAGES.REMOVED(workspaceRole.name), workspaceRole };
  }
}
