import { Injectable } from '@nestjs/common';

import type { SortOrder } from '@/common/enums/pagination.enum';
import { PrismaService } from '@/prisma/prisma.service';
import type { Db } from '@/prisma/prisma.types';
import { containsEveryWord } from '@/prisma/text-search.sql';
import { OMIT_PASSWORD, PUBLIC_USER_SELECT } from '@/users/constants/users.constants';
import type { SafeUser } from '@/users/types/users.type';
import { Prisma, type Task, type User, type Workspace } from 'generated/prisma/client';

/** Same shape as AdminWorkspaceType, so the service returns the rows without mapping them. */
const ADMIN_WORKSPACE_SELECT = {
  id: true,
  name: true,
  code: true,
  taskPrefix: true,
  description: true,
  isDefault: true,
  active: true,
  recoveryDate: true,
  releasedAt: true,
  createdAt: true,
  updatedAt: true,
  owner: { select: PUBLIC_USER_SELECT },
} satisfies Prisma.WorkspaceSelect;

const ADMIN_TASK_SELECT = {
  id: true,
  title: true,
  description: true,
  dueDate: true,
  active: true,
  createdAt: true,
  updatedAt: true,
  sequenceNumber: true,
  workspace: { select: { id: true, name: true, active: true, taskPrefix: true } },
  status: { select: { id: true, name: true, color: true } },
  category: { select: { id: true, name: true, color: true } },
  createdBy: { select: PUBLIC_USER_SELECT },
  assignees: { select: { user: { select: PUBLIC_USER_SELECT } } },
} satisfies Prisma.TaskSelect;

export type AdminWorkspaceRow = Prisma.WorkspaceGetPayload<{
  select: typeof ADMIN_WORKSPACE_SELECT;
}>;
export type AdminTaskRow = Prisma.TaskGetPayload<{ select: typeof ADMIN_TASK_SELECT }>;

type CommonFilters = { search?: string | null; active?: boolean | null };

type FindPageData<Filters> = {
  page: number;
  limit: number;
  sortOrder: SortOrder;
  filters: CommonFilters & Filters;
};

type FindUsersData = FindPageData<{
  workspaceId?: Workspace['id'] | null;
  taskId?: Task['id'] | null;
}>;
type FindWorkspacesData = FindPageData<{ userId?: User['id'] | null; taskId?: Task['id'] | null }>;
type FindTasksData = FindPageData<{
  workspaceId?: Workspace['id'] | null;
  userId?: User['id'] | null;
}>;

type PageOfIds = { ids: string[]; total: number };

/**
 * The only repository whose reads include inactive records.
 * The pages find their ids with raw SQL, because Prisma can't ignore accents, and then read the
 * rows with Prisma. They are not `db`-aware: a transaction client has no `$transaction([...])`.
 */
@Injectable()
export class AdminRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findUsersPage(data: FindUsersData): Promise<{ users: SafeUser[]; total: number }> {
    const { workspaceId, taskId } = data.filters;
    const { ids, total } = await this.findPageOfIds(
      Prisma.sql`"User" t`,
      Prisma.sql`concat_ws(' ', t."name", t."firstSurname", t."secondSurname", t."code",
        t."email", t."documentNumber", t."phoneNumber")`,
      data,
      [
        ...(workspaceId
          ? [
              Prisma.sql`(EXISTS (SELECT 1 FROM "Workspace" w WHERE w."id" = ${workspaceId} AND w."ownerId" = t."id")
                OR EXISTS (SELECT 1 FROM "WorkspaceMember" m WHERE m."workspaceId" = ${workspaceId} AND m."userId" = t."id"))`,
            ]
          : []),
        ...(taskId
          ? [
              Prisma.sql`(EXISTS (SELECT 1 FROM "Task" k WHERE k."id" = ${taskId} AND k."createdById" = t."id")
                OR EXISTS (SELECT 1 FROM "TaskAssignee" a WHERE a."taskId" = ${taskId} AND a."userId" = t."id"))`,
            ]
          : []),
      ],
    );
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      omit: OMIT_PASSWORD,
      orderBy: this.orderBy(data.sortOrder),
    });

    return { users, total };
  }

  async findWorkspacesPage(
    data: FindWorkspacesData,
  ): Promise<{ workspaces: AdminWorkspaceRow[]; total: number }> {
    const { userId, taskId } = data.filters;
    const { ids, total } = await this.findPageOfIds(
      Prisma.sql`"Workspace" t`,
      Prisma.sql`concat_ws(' ', t."name", t."code", t."taskPrefix")`,
      data,
      [
        ...(userId
          ? [
              Prisma.sql`(t."ownerId" = ${userId}
                OR EXISTS (SELECT 1 FROM "WorkspaceMember" m WHERE m."workspaceId" = t."id" AND m."userId" = ${userId}))`,
            ]
          : []),
        ...(taskId
          ? [Prisma.sql`t."id" = (SELECT k."workspaceId" FROM "Task" k WHERE k."id" = ${taskId})`]
          : []),
      ],
    );
    const workspaces = await this.prisma.workspace.findMany({
      where: { id: { in: ids } },
      select: ADMIN_WORKSPACE_SELECT,
      orderBy: this.orderBy(data.sortOrder),
    });

    return { workspaces, total };
  }

  async findTasksPage(data: FindTasksData): Promise<{ tasks: AdminTaskRow[]; total: number }> {
    const { workspaceId, userId } = data.filters;
    const { ids, total } = await this.findPageOfIds(
      Prisma.sql`"Task" t JOIN "Workspace" w ON w."id" = t."workspaceId"`,
      // The task code is not a column: it is built here like toTaskCode does
      Prisma.sql`concat_ws(' ', t."title", w."taskPrefix" || '-' || t."sequenceNumber")`,
      data,
      [
        ...(workspaceId ? [Prisma.sql`t."workspaceId" = ${workspaceId}`] : []),
        ...(userId
          ? [
              Prisma.sql`(t."createdById" = ${userId}
                OR EXISTS (SELECT 1 FROM "TaskAssignee" a WHERE a."taskId" = t."id" AND a."userId" = ${userId}))`,
            ]
          : []),
      ],
    );
    const tasks = await this.prisma.task.findMany({
      where: { id: { in: ids } },
      select: ADMIN_TASK_SELECT,
      orderBy: this.orderBy(data.sortOrder),
    });

    return { tasks, total };
  }

  findUserById(id: User['id'], db: Db = this.prisma): Promise<SafeUser | null> {
    return db.user.findUnique({ where: { id }, omit: OMIT_PASSWORD });
  }

  activateUser(id: User['id'], db: Db = this.prisma): Promise<SafeUser> {
    return db.user.update({
      where: { id },
      data: { active: true, deactivatedByAdmin: false, recoveryDate: null },
      omit: OMIT_PASSWORD,
    });
  }

  /**
   * Without a recovery date the account is never released. The sessions end for good: the old
   * tokens don't work again if the account is activated later.
   */
  deactivateUser(id: User['id'], db: Db = this.prisma): Promise<SafeUser> {
    return db.user.update({
      where: { id },
      data: {
        active: false,
        deactivatedByAdmin: true,
        recoveryDate: null,
        sessionsRevokedAt: new Date(),
      },
      omit: OMIT_PASSWORD,
    });
  }

  findWorkspaceById(id: Workspace['id'], db: Db = this.prisma): Promise<AdminWorkspaceRow | null> {
    return db.workspace.findUnique({ where: { id }, select: ADMIN_WORKSPACE_SELECT });
  }

  /** An active workspace is neither waiting to be recovered nor released. */
  activateWorkspace(id: Workspace['id'], db: Db = this.prisma): Promise<AdminWorkspaceRow> {
    return db.workspace.update({
      where: { id },
      data: { active: true, recoveryDate: null, releasedAt: null },
      select: ADMIN_WORKSPACE_SELECT,
    });
  }

  deactivateWorkspace(
    id: Workspace['id'],
    recoveryDate: NonNullable<Workspace['recoveryDate']>,
    db: Db = this.prisma,
  ): Promise<AdminWorkspaceRow> {
    return db.workspace.update({
      where: { id },
      data: { active: false, recoveryDate },
      select: ADMIN_WORKSPACE_SELECT,
    });
  }

  findTaskById(id: Task['id'], db: Db = this.prisma): Promise<AdminTaskRow | null> {
    return db.task.findUnique({ where: { id }, select: ADMIN_TASK_SELECT });
  }

  activateTask(id: Task['id'], db: Db = this.prisma): Promise<AdminTaskRow> {
    return db.task.update({ where: { id }, data: { active: true }, select: ADMIN_TASK_SELECT });
  }

  deactivateTask(id: Task['id'], db: Db = this.prisma): Promise<AdminTaskRow> {
    return db.task.update({ where: { id }, data: { active: false }, select: ADMIN_TASK_SELECT });
  }

  /** `from` must call the listed table `t`. `searchable` is the text the search looks in. */
  private async findPageOfIds(
    from: Prisma.Sql,
    searchable: Prisma.Sql,
    { page, limit, sortOrder, filters: { search, active } }: FindPageData<object>,
    conditions: Prisma.Sql[],
  ): Promise<PageOfIds> {
    const where = Prisma.join(
      [
        Prisma.sql`TRUE`,
        ...(typeof active === 'boolean' ? [Prisma.sql`t."active" = ${active}`] : []),
        ...(search
          ? [Prisma.sql`(t."id" = ${search} OR (${containsEveryWord(searchable, search)}))`]
          : []),
        ...conditions,
      ],
      ' AND ',
    );
    const direction = sortOrder === 'asc' ? Prisma.sql`ASC` : Prisma.sql`DESC`;

    const [rows, [{ total }]] = await this.prisma.$transaction([
      this.prisma.$queryRaw<{ id: string }[]>`
        SELECT t."id" FROM ${from} WHERE ${where}
        ORDER BY t."createdAt" ${direction}, t."id" ${direction}
        LIMIT ${limit} OFFSET ${(page - 1) * limit}
      `,
      this.prisma.$queryRaw<[{ total: number }]>`
        SELECT count(*)::int AS "total" FROM ${from} WHERE ${where}
      `,
    ]);

    return { ids: rows.map(({ id }) => id), total };
  }

  /** The same order as the ids. The id breaks ties, so pages never repeat or skip a record. */
  private orderBy(sortOrder: SortOrder) {
    return [{ createdAt: sortOrder }, { id: sortOrder }];
  }
}
