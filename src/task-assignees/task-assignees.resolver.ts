import { Resolver, Mutation, Query, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '@/login/guards/jwt-auth.guard';
import { CurrentUser } from '@/login/decorators/current-user.decorator';
import { AddTaskAssigneeInput } from '@/task-assignees/dto/add-task-assignee.input';
import { TaskAssigneeActionType } from '@/task-assignees/entities/task-assignee-action.type';
import { PaginatedTaskAssigneesType } from '@/task-assignees/entities/paginated-task-assignees.type';
import { TaskAssigneesService } from '@/task-assignees/task-assignees.service';
import { TASK_ASSIGNEE_MESSAGES } from '@/task-assignees/constants/task-assignees-messages.constants';
import type { Task, User } from 'generated/prisma/client';
import { PaginationArgsInput } from '@/common/dto/pagination-args.input';

@Resolver()
@UseGuards(JwtAuthGuard)
export class TaskAssigneesResolver {
  constructor(private readonly taskAssigneesService: TaskAssigneesService) {}

  @Mutation(() => TaskAssigneeActionType, { name: 'addMyTaskAssignee' })
  async addMyTaskAssignee(
    @CurrentUser('id') userId: User['id'],
    @Args('input') input: AddTaskAssigneeInput,
  ): Promise<TaskAssigneeActionType> {
    const assignee = await this.taskAssigneesService.create(userId, input);

    return {
      message: TASK_ASSIGNEE_MESSAGES.ADDED(assignee.code),
      assignee,
    };
  }

  @Query(() => PaginatedTaskAssigneesType, { name: 'myTaskAssignees' })
  findMyTaskAssignees(
    @CurrentUser('id') userId: User['id'],
    @Args('taskId', { type: () => String }) taskId: Task['id'],
    @Args('pagination', { type: () => PaginationArgsInput, nullable: true })
    pagination?: PaginationArgsInput,
    @Args('search', { type: () => String, nullable: true }) search?: string | null,
  ): Promise<PaginatedTaskAssigneesType> {
    return this.taskAssigneesService.findMany(userId, taskId, pagination, search ?? null);
  }

  @Mutation(() => TaskAssigneeActionType, { name: 'removeMyTaskAssignee' })
  async removeMyTaskAssignee(
    @CurrentUser('id') userId: User['id'],
    @Args('taskId', { type: () => String }) taskId: Task['id'],
    @Args('assigneeId', { type: () => String }) assigneeId: User['id'],
  ): Promise<TaskAssigneeActionType> {
    const assignee = await this.taskAssigneesService.remove(userId, taskId, assigneeId);

    return {
      message: TASK_ASSIGNEE_MESSAGES.REMOVED(assignee.code),
      assignee,
    };
  }

  // No policy: it only ever touches the caller's own assignment
  @Mutation(() => TaskAssigneeActionType, { name: 'leaveTask' })
  async leaveTask(
    @CurrentUser('id') userId: User['id'],
    @Args('taskId', { type: () => ID }) taskId: Task['id'],
  ): Promise<TaskAssigneeActionType> {
    const assignee = await this.taskAssigneesService.leave(userId, taskId);

    return { message: TASK_ASSIGNEE_MESSAGES.LEFT, assignee };
  }
}
