import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  AdminRepository,
  type AdminTaskRow,
  type AdminWorkspaceRow,
} from '@/admin/admin.repository';
import { AdminTasksFiltersInput } from '@/admin/dto/admin-tasks-filters.input';
import { AdminUsersFiltersInput } from '@/admin/dto/admin-users-filters.input';
import { AdminWorkspacesFiltersInput } from '@/admin/dto/admin-workspaces-filters.input';
import { AdminTaskType } from '@/admin/entities/admin-task.type';
import { AdminUserType } from '@/admin/entities/admin-user.type';
import { AdminWorkspaceType } from '@/admin/entities/admin-workspace.type';
import { PaginatedAdminTasksType } from '@/admin/entities/paginated-admin-tasks.type';
import { PaginatedAdminUsersType } from '@/admin/entities/paginated-admin-users.type';
import { PaginatedAdminWorkspacesType } from '@/admin/entities/paginated-admin-workspaces.type';
import { AuditLogService } from '@/audit-log/audit-log.service';
import { AuditLogsFiltersInput } from '@/audit-log/dto/audit-logs-filters.input';
import { PaginatedAuditLogsType } from '@/audit-log/entities/paginated-audit-logs.type';
import { LIMIT_DEFAULT, PAGE_DEFAULT } from '@/common/constants/pagination.constants';
import { PaginationArgsInput } from '@/common/dto/pagination-args.input';
import { AppEventEmitterService } from '@/common/event-emitter.service';
import { UserNotFoundException } from '@/common/exceptions/user-not-found.exception';
import { addDays } from '@/common/utils/date.util';
import { paginationMeta } from '@/common/utils/pagination.util';
import { isUniqueViolation } from '@/prisma/prisma.errors';
import { toTaskCode } from '@/tasks/utils/task-code.util';
import type { SafeUser } from '@/users/types/users.type';
import { assertIsAdmin } from '@/users/utils/user-access.util';
import { WORKSPACE_RECOVERY_DAYS } from '@/workspace/constants/workspace.constants';
import type { Task, User, Workspace } from 'generated/prisma/client';

/**
 * What only admins can do. It reaches every record, inactive ones included.
 * Each method checks the role again: it can't trust that every caller went through AdminGuard.
 * The changes are logged with ADMIN_* actions, which the histories of the users never show.
 */
@Injectable()
export class AdminService {
  constructor(
    private readonly adminRepo: AdminRepository,
    private readonly auditLogService: AuditLogService,
    private readonly eventEmitter: AppEventEmitterService,
  ) {}

  async findUsers(
    actor: SafeUser,
    pagination?: PaginationArgsInput,
    filters: AdminUsersFiltersInput = {},
  ): Promise<PaginatedAdminUsersType> {
    assertIsAdmin(actor);

    const page = this.toPage(pagination);
    const { users, total } = await this.adminRepo.findUsersPage({ ...page, filters });

    return { users, meta: paginationMeta(total, page.page, page.limit) };
  }

  async findWorkspaces(
    actor: SafeUser,
    pagination?: PaginationArgsInput,
    filters: AdminWorkspacesFiltersInput = {},
  ): Promise<PaginatedAdminWorkspacesType> {
    assertIsAdmin(actor);

    const page = this.toPage(pagination);
    const { workspaces, total } = await this.adminRepo.findWorkspacesPage({ ...page, filters });

    return { workspaces, meta: paginationMeta(total, page.page, page.limit) };
  }

  async findTasks(
    actor: SafeUser,
    pagination?: PaginationArgsInput,
    filters: AdminTasksFiltersInput = {},
  ): Promise<PaginatedAdminTasksType> {
    assertIsAdmin(actor);

    const page = this.toPage(pagination);
    const { tasks, total } = await this.adminRepo.findTasksPage({ ...page, filters });

    return {
      tasks: tasks.map((task) => this.toTaskType(task)),
      meta: paginationMeta(total, page.page, page.limit),
    };
  }

  findAuditLogs(
    actor: SafeUser,
    pagination?: PaginationArgsInput,
    filters?: AuditLogsFiltersInput,
  ): Promise<PaginatedAuditLogsType> {
    return this.auditLogService.findMany(actor, pagination, filters);
  }

  /** Also for users who deleted their own account, until it is released. */
  async activateUser(actor: SafeUser, id: User['id']): Promise<AdminUserType> {
    assertIsAdmin(actor);

    const { active, releasedAt } = await this.findUserOrThrow(id);
    if (active) throw new ConflictException('The user is already active');
    if (releasedAt) throw new ConflictException('The account was permanently deleted');

    const user = await this.adminRepo.activateUser(id);
    this.logUserChange(actor, user);

    return user;
  }

  /** Signs the user out everywhere. Only an admin can activate the account again. */
  async deactivateUser(actor: SafeUser, id: User['id']): Promise<AdminUserType> {
    assertIsAdmin(actor);
    if (actor.id === id) throw new BadRequestException('You cannot deactivate your own account');

    const { active } = await this.findUserOrThrow(id);
    if (!active) throw new ConflictException('The user is already inactive');

    const user = await this.adminRepo.deactivateUser(id);
    this.logUserChange(actor, user);

    return user;
  }

  /** Also brings back a released workspace, unless its owner already reused the name. */
  async activateWorkspace(actor: SafeUser, id: Workspace['id']): Promise<AdminWorkspaceType> {
    assertIsAdmin(actor);

    const { active, name } = await this.findWorkspaceOrThrow(id);
    if (active) throw new ConflictException('The workspace is already active');

    try {
      const workspace = await this.adminRepo.activateWorkspace(id);
      this.logWorkspaceChange(actor, workspace);

      return workspace;
    } catch (e) {
      if (isUniqueViolation(e)) {
        throw new ConflictException(`The owner already has another workspace named ${name}`);
      }
      throw e;
    }
  }

  /** Unlike the owner, an admin can also deactivate a default workspace. */
  async deactivateWorkspace(actor: SafeUser, id: Workspace['id']): Promise<AdminWorkspaceType> {
    assertIsAdmin(actor);

    const { active } = await this.findWorkspaceOrThrow(id);
    if (!active) throw new ConflictException('The workspace is already inactive');

    const workspace = await this.adminRepo.deactivateWorkspace(
      id,
      addDays(new Date(), WORKSPACE_RECOVERY_DAYS),
    );
    this.logWorkspaceChange(actor, workspace);

    return workspace;
  }

  /** Users still can't see the task while its workspace is inactive. */
  async activateTask(actor: SafeUser, id: Task['id']): Promise<AdminTaskType> {
    assertIsAdmin(actor);

    const { active } = await this.findTaskOrThrow(id);
    if (active) throw new ConflictException('The task is already active');

    const task = await this.adminRepo.activateTask(id);
    this.logTaskChange(actor, task);

    return this.toTaskType(task);
  }

  async deactivateTask(actor: SafeUser, id: Task['id']): Promise<AdminTaskType> {
    assertIsAdmin(actor);

    const { active } = await this.findTaskOrThrow(id);
    if (!active) throw new ConflictException('The task is already inactive');

    const task = await this.adminRepo.deactivateTask(id);
    this.logTaskChange(actor, task);

    return this.toTaskType(task);
  }

  private async findUserOrThrow(id: User['id']): Promise<SafeUser> {
    const user = await this.adminRepo.findUserById(id);
    if (!user) throw new UserNotFoundException();

    return user;
  }

  private async findWorkspaceOrThrow(id: Workspace['id']): Promise<AdminWorkspaceRow> {
    const workspace = await this.adminRepo.findWorkspaceById(id);
    if (!workspace) throw new NotFoundException('Workspace not found');

    return workspace;
  }

  private async findTaskOrThrow(id: Task['id']): Promise<AdminTaskRow> {
    const task = await this.adminRepo.findTaskById(id);
    if (!task) throw new NotFoundException('Task not found');

    return task;
  }

  /** `user` is the one already changed. */
  private logUserChange(actor: SafeUser, { id, code, active }: SafeUser): void {
    this.eventEmitter.emitAuditLog({
      userId: actor.id,
      action: active ? 'ADMIN_ACTIVATE_USER' : 'ADMIN_DEACTIVATE_USER',
      entityId: id,
      entity: 'User',
      description: `An admin ${active ? 'activated' : 'deactivated'} the account of ${code}`,
      before: { active: !active },
      after: { active },
    });
  }

  /** `workspace` is the one already changed. */
  private logWorkspaceChange(actor: SafeUser, { id, name, active }: AdminWorkspaceRow): void {
    this.eventEmitter.emitAuditLog({
      userId: actor.id,
      action: active ? 'ADMIN_ACTIVATE_WORKSPACE' : 'ADMIN_DEACTIVATE_WORKSPACE',
      workspaceId: id,
      entityId: id,
      entity: 'Workspace',
      description: `An admin ${active ? 'activated' : 'deactivated'} the workspace "${name}"`,
      before: { active: !active },
      after: { active },
    });
  }

  /** `task` is the one already changed. */
  private logTaskChange(actor: SafeUser, { id, title, active, workspace }: AdminTaskRow): void {
    this.eventEmitter.emitAuditLog({
      userId: actor.id,
      action: active ? 'ADMIN_ACTIVATE_TASK' : 'ADMIN_DEACTIVATE_TASK',
      workspaceId: workspace.id,
      entityId: id,
      entity: 'Task',
      description: `An admin ${active ? 'activated' : 'deactivated'} the task "${title}"`,
      before: { active: !active },
      after: { active },
    });
  }

  private toPage({
    limit = LIMIT_DEFAULT,
    page = PAGE_DEFAULT,
    sortOrder = 'desc',
  }: PaginationArgsInput = {}): Required<PaginationArgsInput> {
    return { limit, page, sortOrder };
  }

  private toTaskType(task: AdminTaskRow): AdminTaskType {
    return {
      id: task.id,
      title: task.title,
      code: toTaskCode(task),
      description: task.description,
      dueDate: task.dueDate,
      active: task.active,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
      status: task.status,
      category: task.category,
      workspace: task.workspace,
      createdBy: task.createdBy,
      assignees: task.assignees.map(({ user }) => user),
    };
  }
}
