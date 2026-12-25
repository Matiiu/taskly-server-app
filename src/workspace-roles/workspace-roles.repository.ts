import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/prisma/prisma.service';
import type { Db } from '@/prisma/prisma.types';
import type { Prisma, WorkspaceRole, Workspace } from 'generated/prisma/client';
import { SortOrder } from '@/common/enums/pagination.enum';

export type CreateWorkspaceRoleData = Pick<
  WorkspaceRole,
  'workspaceId' | 'name' | 'description' | 'permissions'
>;

export type UpdateWorkspaceRoleData = Partial<
  Pick<WorkspaceRole, 'name' | 'description' | 'permissions'>
>;

type FindPageData = {
  workspaceId: Workspace['id'];
  page: number;
  limit: number;
  sortOrder: SortOrder;
  search: string | null;
};

/** Every workspace role query is scoped to a workspace: workspace roles never cross workspaces. */
@Injectable()
export class WorkspaceRolesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Not `db`-aware: the batch `$transaction([...])` form is not available on a transaction client.
   */
  async findPage({
    workspaceId,
    page,
    limit,
    sortOrder,
    search,
  }: FindPageData): Promise<{ workspaceRoles: WorkspaceRole[]; total: number }> {
    const where: Prisma.WorkspaceRoleWhereInput = {
      workspaceId,
      ...(search?.trim() && { name: { contains: search.trim(), mode: 'insensitive' } }),
    };

    const [workspaceRoles, total] = await this.prisma.$transaction([
      this.prisma.workspaceRole.findMany({
        skip: (page - 1) * limit,
        take: limit,
        where,
        orderBy: { createdAt: sortOrder },
      }),
      this.prisma.workspaceRole.count({ where }),
    ]);

    return { workspaceRoles, total };
  }

  async existsInWorkspace(workspaceId: Workspace['id'], db: Db = this.prisma): Promise<boolean> {
    const workspaceRole = await db.workspaceRole.findFirst({
      where: { workspaceId },
      select: { id: true },
    });
    return workspaceRole !== null;
  }

  /** Returns how many workspace roles were created. */
  async createMany(
    workspaceId: Workspace['id'],
    workspaceRoles: Pick<WorkspaceRole, 'name' | 'description' | 'permissions' | 'isSystem'>[],
    db: Db = this.prisma,
  ): Promise<number> {
    const { count } = await db.workspaceRole.createMany({
      data: workspaceRoles.map((workspaceRole) => ({ workspaceId, ...workspaceRole })),
    });
    return count;
  }

  findById(
    workspaceId: Workspace['id'],
    id: WorkspaceRole['id'],
    db: Db = this.prisma,
  ): Promise<WorkspaceRole | null> {
    return db.workspaceRole.findFirst({ where: { id, workspaceId } });
  }

  countMembers(id: WorkspaceRole['id'], db: Db = this.prisma): Promise<number> {
    return db.workspaceMember.count({ where: { roleId: id } });
  }

  create(
    { workspaceId, name, description, permissions }: CreateWorkspaceRoleData,
    db: Db = this.prisma,
  ): Promise<WorkspaceRole> {
    return db.workspaceRole.create({ data: { workspaceId, name, description, permissions } });
  }

  update(
    id: WorkspaceRole['id'],
    data: UpdateWorkspaceRoleData,
    db: Db = this.prisma,
  ): Promise<WorkspaceRole> {
    return db.workspaceRole.update({ where: { id }, data });
  }

  delete(id: WorkspaceRole['id'], db: Db = this.prisma): Promise<WorkspaceRole> {
    return db.workspaceRole.delete({ where: { id } });
  }
}
