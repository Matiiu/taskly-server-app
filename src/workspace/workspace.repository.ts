import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/prisma/prisma.service';
import type { Db } from '@/prisma/prisma.types';
import type { Prisma, User, Workspace } from 'generated/prisma/client';

export type CreateWorkspaceData = Pick<
  Workspace,
  'name' | 'code' | 'taskPrefix' | 'description' | 'isDefault' | 'ownerId'
>;

/** Fields left undefined are not changed. */
export type UpdateWorkspaceData = Partial<Pick<Workspace, 'name' | 'taskPrefix' | 'description'>>;

type FindConflictingData = Pick<Workspace, 'ownerId' | 'name' | 'taskPrefix'> & {
  /** The workspace being updated, which can't conflict with itself. */
  excludeId?: Workspace['id'];
};

/** A workspace plus the user's own membership (0 or 1 row), which tells how they relate to it. */
export type WorkspaceWithMembership = Workspace & { members: { userId: User['id'] }[] };

const membershipOf = (userId: User['id']) =>
  ({
    members: { where: { userId }, select: { userId: true } },
  }) satisfies Prisma.WorkspaceInclude;

@Injectable()
export class WorkspaceRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: CreateWorkspaceData, db: Db = this.prisma): Promise<Workspace> {
    return db.workspace.create({ data });
  }

  findById(id: Workspace['id'], db: Db = this.prisma): Promise<Workspace | null> {
    return db.workspace.findUnique({ where: { id, active: true } });
  }

  /**
   * The owner's workspace that already uses the name or the task prefix, if any.
   * Mirrors the unique indexes, so it also sees inactive workspaces: they still hold their
   * prefix, and their name until they are released.
   */
  findConflicting(
    { ownerId, name, taskPrefix, excludeId }: FindConflictingData,
    db: Db = this.prisma,
  ): Promise<Pick<Workspace, 'taskPrefix' | 'active'> | null> {
    return db.workspace.findFirst({
      where: {
        ownerId,
        OR: [{ taskPrefix }, { name, releasedAt: null }],
        ...(excludeId && { id: { not: excludeId } }),
      },
      select: { taskPrefix: true, active: true },
    });
  }

  /** Active workspaces the user owns or is a member of. */
  findManyByUser(userId: User['id'], db: Db = this.prisma): Promise<WorkspaceWithMembership[]> {
    return db.workspace.findMany({
      where: { active: true, OR: [{ ownerId: userId }, { members: { some: { userId } } }] },
      include: membershipOf(userId),
      orderBy: { createdAt: 'asc' },
    });
  }

  /** Returns the workspace with the membership of `userId`, like `findManyByUser`. */
  update(
    id: Workspace['id'],
    userId: User['id'],
    data: UpdateWorkspaceData,
    db: Db = this.prisma,
  ): Promise<WorkspaceWithMembership> {
    return db.workspace.update({
      where: { id },
      data: { name: data.name, taskPrefix: data.taskPrefix, description: data.description },
      include: membershipOf(userId),
    });
  }

  /** Soft delete: the workspace and everything in it are kept but hidden. */
  deactivate(
    id: Workspace['id'],
    recoveryDate: NonNullable<Workspace['recoveryDate']>,
    db: Db = this.prisma,
  ): Promise<Workspace> {
    return db.workspace.update({ where: { id }, data: { active: false, recoveryDate } });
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
