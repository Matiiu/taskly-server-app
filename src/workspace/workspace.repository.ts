import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/prisma/prisma.service';
import type { Db } from '@/prisma/prisma.types';
import type { User, Workspace } from 'generated/prisma/client';

export type CreateWorkspaceData = Pick<
  Workspace,
  'name' | 'code' | 'taskPrefix' | 'description' | 'isDefault' | 'ownerId'
>;

/** A workspace plus the user's own membership (0 or 1 row), which tells how they relate to it. */
export type WorkspaceWithMembership = Workspace & { members: { userId: User['id'] }[] };

@Injectable()
export class WorkspaceRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: CreateWorkspaceData, db: Db = this.prisma): Promise<Workspace> {
    return db.workspace.create({ data });
  }

  /** Active workspaces the user owns or is a member of. */
  findManyByUser(userId: User['id'], db: Db = this.prisma): Promise<WorkspaceWithMembership[]> {
    return db.workspace.findMany({
      where: { active: true, OR: [{ ownerId: userId }, { members: { some: { userId } } }] },
      include: { members: { where: { userId }, select: { userId: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  /** Atomic increment: concurrent callers never receive the same number. */
  async incrementTaskSequence(id: Workspace['id'], db: Db = this.prisma): Promise<number> {
    const { lastTaskSequence } = await db.workspace.update({
      where: { id },
      data: { lastTaskSequence: { increment: 1 } },
      select: { lastTaskSequence: true },
    });
    return lastTaskSequence;
  }
}
