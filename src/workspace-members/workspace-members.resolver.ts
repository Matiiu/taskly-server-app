import { UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';

import { Can } from '@/authorization/decorators/can.decorator';
import { PolicyGuard } from '@/authorization/guards/policy.guard';
import { PaginationArgsInput } from '@/common/dto/pagination-args.input';
import { MutationPayload } from '@/common/entities/mutation-payload.factory';
import { CurrentUser } from '@/login/decorators/current-user.decorator';
import { JwtAuthGuard } from '@/login/guards/jwt-auth.guard';
import { WORKSPACE_MEMBER_MESSAGES } from '@/workspace-members/constants/workspace-members-messages.constants';
import { AddWorkspaceMemberInput } from '@/workspace-members/dto/add-workspace-member.input';
import { PaginatedWorkspaceMembersType } from '@/workspace-members/entities/paginated-workspace-members.type';
import { WorkspaceMemberType } from '@/workspace-members/entities/workspace-member.type';
import { WorkspaceMembersService } from '@/workspace-members/workspace-members.service';
import type { User, Workspace } from 'generated/prisma/client';

const AddWorkspaceMemberPayload = MutationPayload('AddWorkspaceMemberPayload', {
  member: WorkspaceMemberType,
});
const RemoveWorkspaceMemberPayload = MutationPayload('RemoveWorkspaceMemberPayload', {
  member: WorkspaceMemberType,
});
const LeaveWorkspacePayload = MutationPayload('LeaveWorkspacePayload', {
  member: WorkspaceMemberType,
});

@Resolver()
@UseGuards(JwtAuthGuard)
export class WorkspaceMembersResolver {
  constructor(private readonly membersService: WorkspaceMembersService) {}

  @Query(() => PaginatedWorkspaceMembersType, { name: 'workspaceMembers' })
  @Can('workspaceMember.view')
  @UseGuards(PolicyGuard)
  findMany(
    @Args('workspaceId', { type: () => ID }) workspaceId: Workspace['id'],
    @Args('pagination', { type: () => PaginationArgsInput, nullable: true })
    pagination?: PaginationArgsInput,
    @Args('search', { type: () => String, nullable: true }) search?: string | null,
    @Args('roleName', { type: () => String, nullable: true }) roleName?: string | null,
  ): Promise<PaginatedWorkspaceMembersType> {
    return this.membersService.findMany(workspaceId, pagination, search ?? null, roleName ?? null);
  }

  @Mutation(() => AddWorkspaceMemberPayload, { name: 'addWorkspaceMember' })
  @Can('workspaceMember.add')
  @UseGuards(PolicyGuard)
  async add(
    @CurrentUser('id') actorId: User['id'],
    @Args('workspaceId', { type: () => ID }) workspaceId: Workspace['id'],
    @Args('input') input: AddWorkspaceMemberInput,
  ): Promise<InstanceType<typeof AddWorkspaceMemberPayload>> {
    const member = await this.membersService.add(actorId, workspaceId, input);
    return { message: WORKSPACE_MEMBER_MESSAGES.ADDED(member.user.code), member };
  }

  @Mutation(() => RemoveWorkspaceMemberPayload, { name: 'removeWorkspaceMember' })
  @Can('workspaceMember.remove')
  @UseGuards(PolicyGuard)
  async remove(
    @CurrentUser('id') actorId: User['id'],
    @Args('workspaceId', { type: () => ID }) workspaceId: Workspace['id'],
    @Args('userId', { type: () => ID }) userId: User['id'],
  ): Promise<InstanceType<typeof RemoveWorkspaceMemberPayload>> {
    const member = await this.membersService.remove(actorId, workspaceId, userId);
    return { message: WORKSPACE_MEMBER_MESSAGES.REMOVED(member.user.code), member };
  }

  @Mutation(() => LeaveWorkspacePayload, { name: 'leaveWorkspace' })
  @Can('workspaceMember.leave')
  @UseGuards(PolicyGuard)
  async leave(
    @CurrentUser('id') userId: User['id'],
    @Args('workspaceId', { type: () => ID }) workspaceId: Workspace['id'],
  ): Promise<InstanceType<typeof LeaveWorkspacePayload>> {
    const member = await this.membersService.leave(userId, workspaceId);
    return { message: WORKSPACE_MEMBER_MESSAGES.LEFT, member };
  }
}
