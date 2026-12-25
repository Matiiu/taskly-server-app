import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/prisma/prisma.service';
import type { Db } from '@/prisma/prisma.types';
import { SortOrder } from '@/common/enums/pagination.enum';
import { PUBLIC_USER_SELECT } from '@/users/constants/users.constants';
import { WORKSPACE_ROLE_SELECT } from '@/workspace-roles/constants/workspace-role.constants';
import type { Prisma, User, Workspace, WorkspaceMember } from 'generated/prisma/client';

/** Same shape as WorkspaceMemberType, so the service returns the rows without mapping them. */
const MEMBER_SELECT = {
  joinedAt: true,
  role: { select: WORKSPACE_ROLE_SELECT },
  user: { select: PUBLIC_USER_SELECT },
} satisfies Prisma.WorkspaceMemberSelect;

export type MemberWithRelations = Prisma.WorkspaceMemberGetPayload<{
  select: typeof MEMBER_SELECT;
}>;

export type CreateWorkspaceMemberData = Pick<
  WorkspaceMember,
  'workspaceId' | 'userId' | 'roleId' | 'invitedById'
>;

type FindPageData = {
  workspaceId: Workspace['id'];
  page: number;
  limit: number;
  sortOrder: SortOrder;
  search: string | null;
  roleName: string | null;
};

/** Every member query is scoped to a workspace. */
@Injectable()
export class WorkspaceMembersRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Active users only, searched by name, surnames or code, and filtered by role name.
   * Not `db`-aware: the batch `$transaction([...])` form is not available on a transaction client.
   */
  async findPage({
    workspaceId,
    page,
    limit,
    sortOrder,
    search,
    roleName,
  }: FindPageData): Promise<{ members: MemberWithRelations[]; total: number }> {
    const term = search?.trim();
    const role = roleName?.trim();
    const contains = { contains: term, mode: 'insensitive' } as const;

    const where: Prisma.WorkspaceMemberWhereInput = {
      workspaceId,
      ...(role && { role: { name: { contains: role, mode: 'insensitive' } } }),
      user: {
        active: true,
        ...(term && {
          OR: [
            { name: contains },
            { firstSurname: contains },
            { secondSurname: contains },
            { code: contains },
          ],
        }),
      },
    };

    const [members, total] = await this.prisma.$transaction([
      this.prisma.workspaceMember.findMany({
        where,
        select: MEMBER_SELECT,
        // The id breaks ties between equal names, so pages never repeat or skip a member
        orderBy: [
          { user: { name: sortOrder } },
          { user: { firstSurname: sortOrder } },
          { userId: sortOrder },
        ],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.workspaceMember.count({ where }),
    ]);

    return { members, total };
  }

  findByUser(
    workspaceId: Workspace['id'],
    userId: User['id'],
    db: Db = this.prisma,
  ): Promise<MemberWithRelations | null> {
    return db.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
      select: MEMBER_SELECT,
    });
  }

  create(data: CreateWorkspaceMemberData, db: Db = this.prisma): Promise<MemberWithRelations> {
    return db.workspaceMember.create({ data, select: MEMBER_SELECT });
  }

  /** Returns false when the user was no longer a member. */
  async delete(
    workspaceId: Workspace['id'],
    userId: User['id'],
    db: Db = this.prisma,
  ): Promise<boolean> {
    const { count } = await db.workspaceMember.deleteMany({ where: { workspaceId, userId } });
    return count > 0;
  }
}
