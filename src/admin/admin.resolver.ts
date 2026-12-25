import { UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';

import { AdminService } from '@/admin/admin.service';
import { AdminGuard } from '@/admin/guards/admin.guard';
import { ADMIN_MESSAGES } from '@/admin/constants/admin-messages.constants';
import { AdminTasksFiltersInput } from '@/admin/dto/admin-tasks-filters.input';
import { AdminUsersFiltersInput } from '@/admin/dto/admin-users-filters.input';
import { AdminWorkspacesFiltersInput } from '@/admin/dto/admin-workspaces-filters.input';
import { AdminTaskType } from '@/admin/entities/admin-task.type';
import { AdminUserType } from '@/admin/entities/admin-user.type';
import { AdminWorkspaceType } from '@/admin/entities/admin-workspace.type';
import { PaginatedAdminTasksType } from '@/admin/entities/paginated-admin-tasks.type';
import { PaginatedAdminUsersType } from '@/admin/entities/paginated-admin-users.type';
import { PaginatedAdminWorkspacesType } from '@/admin/entities/paginated-admin-workspaces.type';
import { AuditLogsFiltersInput } from '@/audit-log/dto/audit-logs-filters.input';
import { PaginatedAuditLogsType } from '@/audit-log/entities/paginated-audit-logs.type';
import { PaginationArgsInput } from '@/common/dto/pagination-args.input';
import { MutationPayload } from '@/common/entities/mutation-payload.factory';
import { CurrentUser } from '@/login/decorators/current-user.decorator';
import { JwtAuthGuard } from '@/login/guards/jwt-auth.guard';
import type { SafeUser } from '@/users/types/users.type';
import type { Task, User, Workspace } from 'generated/prisma/client';

const ActivateUserPayload = MutationPayload('ActivateUserPayload', { user: AdminUserType });
const DeactivateUserPayload = MutationPayload('DeactivateUserPayload', { user: AdminUserType });
const ActivateWorkspacePayload = MutationPayload('ActivateWorkspacePayload', {
  workspace: AdminWorkspaceType,
});
const DeactivateWorkspacePayload = MutationPayload('DeactivateWorkspacePayload', {
  workspace: AdminWorkspaceType,
});
const ActivateTaskPayload = MutationPayload('ActivateTaskPayload', { task: AdminTaskType });
const DeactivateTaskPayload = MutationPayload('DeactivateTaskPayload', { task: AdminTaskType });

/** Every operation here is only for admins: the guards are on the class, not on each method. */
@Resolver()
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminResolver {
  constructor(private readonly adminService: AdminService) {}

  @Query(() => PaginatedAdminUsersType, { name: 'users' })
  findUsers(
    @CurrentUser() actor: SafeUser,
    @Args('pagination', { type: () => PaginationArgsInput, nullable: true })
    pagination?: PaginationArgsInput,
    @Args('filters', { type: () => AdminUsersFiltersInput, nullable: true })
    filters?: AdminUsersFiltersInput,
  ): Promise<PaginatedAdminUsersType> {
    return this.adminService.findUsers(actor, pagination, filters);
  }

  @Query(() => PaginatedAdminWorkspacesType, { name: 'allWorkspaces' })
  findWorkspaces(
    @CurrentUser() actor: SafeUser,
    @Args('pagination', { type: () => PaginationArgsInput, nullable: true })
    pagination?: PaginationArgsInput,
    @Args('filters', { type: () => AdminWorkspacesFiltersInput, nullable: true })
    filters?: AdminWorkspacesFiltersInput,
  ): Promise<PaginatedAdminWorkspacesType> {
    return this.adminService.findWorkspaces(actor, pagination, filters);
  }

  @Query(() => PaginatedAdminTasksType, { name: 'allTasks' })
  findTasks(
    @CurrentUser() actor: SafeUser,
    @Args('pagination', { type: () => PaginationArgsInput, nullable: true })
    pagination?: PaginationArgsInput,
    @Args('filters', { type: () => AdminTasksFiltersInput, nullable: true })
    filters?: AdminTasksFiltersInput,
  ): Promise<PaginatedAdminTasksType> {
    return this.adminService.findTasks(actor, pagination, filters);
  }

  @Query(() => PaginatedAuditLogsType, { name: 'auditLogs' })
  findAuditLogs(
    @CurrentUser() actor: SafeUser,
    @Args('pagination', { type: () => PaginationArgsInput, nullable: true })
    pagination?: PaginationArgsInput,
    @Args('filters', { type: () => AuditLogsFiltersInput, nullable: true })
    filters?: AuditLogsFiltersInput,
  ): Promise<PaginatedAuditLogsType> {
    return this.adminService.findAuditLogs(actor, pagination, filters);
  }

  @Mutation(() => ActivateUserPayload, { name: 'activateUser' })
  async activateUser(
    @CurrentUser() actor: SafeUser,
    @Args('userId', { type: () => ID }) userId: User['id'],
  ): Promise<InstanceType<typeof ActivateUserPayload>> {
    const user = await this.adminService.activateUser(actor, userId);
    return { message: ADMIN_MESSAGES.USER_ACTIVATED(user), user };
  }

  @Mutation(() => DeactivateUserPayload, { name: 'deactivateUser' })
  async deactivateUser(
    @CurrentUser() actor: SafeUser,
    @Args('userId', { type: () => ID }) userId: User['id'],
  ): Promise<InstanceType<typeof DeactivateUserPayload>> {
    const user = await this.adminService.deactivateUser(actor, userId);
    return { message: ADMIN_MESSAGES.USER_DEACTIVATED(user), user };
  }

  @Mutation(() => ActivateWorkspacePayload, { name: 'activateWorkspace' })
  async activateWorkspace(
    @CurrentUser() actor: SafeUser,
    @Args('workspaceId', { type: () => ID }) workspaceId: Workspace['id'],
  ): Promise<InstanceType<typeof ActivateWorkspacePayload>> {
    const workspace = await this.adminService.activateWorkspace(actor, workspaceId);
    return { message: ADMIN_MESSAGES.WORKSPACE_ACTIVATED(workspace), workspace };
  }

  @Mutation(() => DeactivateWorkspacePayload, { name: 'deactivateWorkspace' })
  async deactivateWorkspace(
    @CurrentUser() actor: SafeUser,
    @Args('workspaceId', { type: () => ID }) workspaceId: Workspace['id'],
  ): Promise<InstanceType<typeof DeactivateWorkspacePayload>> {
    const workspace = await this.adminService.deactivateWorkspace(actor, workspaceId);
    return { message: ADMIN_MESSAGES.WORKSPACE_DEACTIVATED(workspace), workspace };
  }

  @Mutation(() => ActivateTaskPayload, { name: 'activateTask' })
  async activateTask(
    @CurrentUser() actor: SafeUser,
    @Args('taskId', { type: () => ID }) taskId: Task['id'],
  ): Promise<InstanceType<typeof ActivateTaskPayload>> {
    const task = await this.adminService.activateTask(actor, taskId);
    return { message: ADMIN_MESSAGES.TASK_ACTIVATED(task), task };
  }

  @Mutation(() => DeactivateTaskPayload, { name: 'deactivateTask' })
  async deactivateTask(
    @CurrentUser() actor: SafeUser,
    @Args('taskId', { type: () => ID }) taskId: Task['id'],
  ): Promise<InstanceType<typeof DeactivateTaskPayload>> {
    const task = await this.adminService.deactivateTask(actor, taskId);
    return { message: ADMIN_MESSAGES.TASK_DEACTIVATED(task), task };
  }
}
