import { UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';

import { Can } from '@/authorization/decorators/can.decorator';
import { PolicyGuard } from '@/authorization/guards/policy.guard';
import { CurrentUser } from '@/login/decorators/current-user.decorator';
import { JwtAuthGuard } from '@/login/guards/jwt-auth.guard';
import { MutationPayload } from '@/common/entities/mutation-payload.factory';
import { WORKSPACE_MESSAGES } from '@/workspace/constants/workspace-messages.constants';
import { CreateWorkspaceInput } from '@/workspace/dto/create-workspace.input';
import { UpdateWorkspaceInput } from '@/workspace/dto/update-workspace.input';
import { WorkspaceType } from '@/workspace/entities/workspace.type';
import { WorkspaceService } from '@/workspace/workspace.service';
import type { User, Workspace } from 'generated/prisma/client';

const CreateWorkspacePayload = MutationPayload('CreateWorkspacePayload', {
  workspace: WorkspaceType,
});
const UpdateWorkspacePayload = MutationPayload('UpdateWorkspacePayload', {
  workspace: WorkspaceType,
});
const RemoveWorkspacePayload = MutationPayload('RemoveWorkspacePayload', {
  workspace: WorkspaceType,
});

@Resolver()
@UseGuards(JwtAuthGuard)
export class WorkspaceResolver {
  constructor(private readonly workspaceService: WorkspaceService) {}

  // No policy: any signed-in user can create their own workspaces
  @Mutation(() => CreateWorkspacePayload, { name: 'createWorkspace' })
  async create(
    @CurrentUser('id') userId: User['id'],
    @Args('input') input: CreateWorkspaceInput,
  ): Promise<InstanceType<typeof CreateWorkspacePayload>> {
    const workspace = await this.workspaceService.create(userId, input);
    return { message: WORKSPACE_MESSAGES.CREATED(workspace), workspace };
  }

  @Mutation(() => UpdateWorkspacePayload, { name: 'updateWorkspace' })
  @Can('workspace.update')
  @UseGuards(PolicyGuard)
  async update(
    @CurrentUser('id') userId: User['id'],
    @Args('workspaceId', { type: () => ID }) workspaceId: Workspace['id'],
    @Args('input') input: UpdateWorkspaceInput,
  ): Promise<InstanceType<typeof UpdateWorkspacePayload>> {
    const workspace = await this.workspaceService.update(userId, workspaceId, input);
    return { message: WORKSPACE_MESSAGES.UPDATED(workspace), workspace };
  }

  @Mutation(() => RemoveWorkspacePayload, { name: 'removeWorkspace' })
  @Can('workspace.remove')
  @UseGuards(PolicyGuard)
  async remove(
    @CurrentUser('id') userId: User['id'],
    @Args('workspaceId', { type: () => ID }) workspaceId: Workspace['id'],
  ): Promise<InstanceType<typeof RemoveWorkspacePayload>> {
    const workspace = await this.workspaceService.remove(userId, workspaceId);
    return { message: WORKSPACE_MESSAGES.REMOVED(workspace), workspace };
  }

  @Query(() => [WorkspaceType], { name: 'workspaces' })
  findMine(@CurrentUser('id') userId: User['id']): Promise<WorkspaceType[]> {
    return this.workspaceService.findManyByUser(userId);
  }
}
