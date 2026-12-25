import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { AppEventEmitterService } from '@/common/event-emitter.service';
import { EVENTS } from '@/common/constants/events.constants';
import { changedFields } from '@/common/utils/changes.util';
import { addDays } from '@/common/utils/date.util';
import type { WorkspaceSnapshot } from '@/common/types/audit-payload.types';
import type { WorkspaceCreatedEvent } from '@/common/types/events.types';
import type { Db } from '@/prisma/prisma.types';
import {
  WorkspaceRepository,
  type WorkspaceWithMembership,
} from '@/workspace/workspace.repository';
import { WorkspaceRelation } from '@/workspace/enums/workspace-relation.enums';
import { WorkspaceType } from '@/workspace/entities/workspace.type';
import { CreateWorkspaceInput } from '@/workspace/dto/create-workspace.input';
import { UpdateWorkspaceInput } from '@/workspace/dto/update-workspace.input';
import { isUniqueViolation } from '@/prisma/prisma.errors';
import { generateWorkspaceCode } from '@/workspace/utils/workspace-code.util';
import {
  DEFAULT_TASK_PREFIX,
  DEFAULT_WORKSPACE_NAME,
  WORKSPACE_RECOVERY_DAYS,
} from '@/workspace/constants/workspace.constants';
import type { User, Workspace } from 'generated/prisma/client';

@Injectable()
export class WorkspaceService {
  constructor(
    private readonly workspaceRepo: WorkspaceRepository,
    private readonly eventEmitter: AppEventEmitterService,
  ) {}

  /**
   * Creates the owner's default workspace. Meant to run inside the registration transaction.
   * No retry on the code: it is unique per owner and a new user has no other workspaces.
   */
  createDefault(ownerId: User['id'], db?: Db): Promise<Workspace> {
    return this.workspaceRepo.create(
      {
        name: DEFAULT_WORKSPACE_NAME,
        code: generateWorkspaceCode(),
        taskPrefix: DEFAULT_TASK_PREFIX,
        description: null,
        isDefault: true,
        ownerId,
      },
      db,
    );
  }

  /** Creates a workspace owned by the user. Its default statuses and roles are added by listeners. */
  async create(ownerId: User['id'], input: CreateWorkspaceInput): Promise<WorkspaceType> {
    const { name, taskPrefix, description = null } = input;

    await this.assertNameAndPrefixAvailable({ ownerId, name, taskPrefix });

    const workspace = await this.saveOrConflict(() =>
      this.workspaceRepo.create({
        name,
        code: generateWorkspaceCode(),
        taskPrefix,
        description,
        isDefault: false,
        ownerId,
      }),
    );
    this.notifyCreated(workspace, ownerId);

    return this.toWorkspaceType({ ...workspace, members: [] }, ownerId);
  }

  /** A new task prefix also changes the code of the tasks the workspace already has. */
  async update(
    userId: User['id'],
    id: Workspace['id'],
    input: UpdateWorkspaceInput,
  ): Promise<WorkspaceType> {
    const existingWorkspace = await this.findByIdOrThrow(id);
    const { ownerId, name, taskPrefix } = existingWorkspace;
    // The names and prefixes are unique per owner, who may not be the user making the change
    await this.assertNameAndPrefixAvailable({
      ownerId,
      name: input.name ?? name,
      taskPrefix: input.taskPrefix ?? taskPrefix,
      excludeId: id,
    });

    const updatedWorkspace = await this.saveOrConflict(() =>
      this.workspaceRepo.update(id, userId, input),
    );

    const before = this.toSnapshot(existingWorkspace);
    const after = this.toSnapshot(updatedWorkspace);
    this.eventEmitter.emitAuditLog({
      userId,
      action: 'UPDATE_WORKSPACE',
      workspaceId: id,
      entityId: id,
      entity: 'Workspace',
      description: `Workspace "${existingWorkspace.name}" was updated: ${changedFields(before, after).join(', ')}`,
      before,
      after,
    });

    return this.toWorkspaceType(updatedWorkspace, userId);
  }

  /** Soft delete: members, tasks and settings stay in the database, so it can be recovered. */
  async remove(userId: User['id'], id: Workspace['id']): Promise<WorkspaceType> {
    const workspace = await this.findByIdOrThrow(id);
    if (workspace.isDefault) {
      throw new BadRequestException('The default workspace cannot be removed');
    }

    const removedWorkspace = await this.workspaceRepo.deactivate(
      id,
      addDays(new Date(), WORKSPACE_RECOVERY_DAYS),
    );

    this.eventEmitter.emitAuditLog({
      userId,
      action: 'INACTIVATE_WORKSPACE',
      workspaceId: id,
      entityId: id,
      entity: 'Workspace',
      description: `Workspace "${removedWorkspace.name}" was deleted`,
      before: this.toSnapshot(workspace),
      after: null,
    });

    return this.toWorkspaceType({ ...removedWorkspace, members: [] }, userId);
  }

  async findManyByUser(userId: User['id']): Promise<WorkspaceType[]> {
    const workspaces = await this.workspaceRepo.findManyByUser(userId);

    return workspaces.map((workspace) => this.toWorkspaceType(workspace, userId));
  }

  async findByIdOrThrow(id: Workspace['id']): Promise<Workspace> {
    const workspace = await this.workspaceRepo.findById(id);
    if (!workspace) throw new NotFoundException('Workspace not found');

    return workspace;
  }

  /** Next number for a task code. Call it in the same transaction that saves the task. */
  reserveTaskSequence(workspaceId: Workspace['id'], db?: Db): Promise<number> {
    return this.workspaceRepo.incrementTaskSequence(workspaceId, db);
  }

  /** Call after the workspace is committed: logs it and lets listeners seed its defaults. */
  notifyCreated(workspace: Workspace, userId: User['id']): void {
    this.eventEmitter.emitAuditLog({
      userId,
      action: 'CREATE_WORKSPACE',
      workspaceId: workspace.id,
      entityId: workspace.id,
      entity: 'Workspace',
      description: `Workspace "${workspace.name}" was created`,
      after: this.toSnapshot(workspace),
    });

    this.eventEmitter.emit<WorkspaceCreatedEvent>(EVENTS.WORKSPACE_CREATED, {
      workspaceId: workspace.id,
    });
  }

  /** Deleted workspaces count too: they keep their prefix, and their name while recoverable. */
  private async assertNameAndPrefixAvailable(
    data: Parameters<WorkspaceRepository['findConflicting']>[0],
  ): Promise<void> {
    const conflict = await this.workspaceRepo.findConflicting(data);
    if (!conflict) return;

    const holder = conflict.active ? 'Another workspace' : 'A deleted workspace';
    throw new ConflictException(
      conflict.taskPrefix === data.taskPrefix
        ? `${holder} already uses the task prefix ${data.taskPrefix}`
        : `${holder} already uses the name ${data.name}`,
    );
  }

  private async saveOrConflict<T extends Workspace>(write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (e) {
      // Another request took the name or the prefix between the check and the write
      if (isUniqueViolation(e)) {
        throw new ConflictException('The workspace name or task prefix is already in use');
      }
      throw e;
    }
  }

  private toSnapshot({ name, taskPrefix, description }: Workspace): WorkspaceSnapshot {
    return { name, taskPrefix, description };
  }

  private toWorkspaceType(
    workspace: WorkspaceWithMembership,
    currentUserId: User['id'],
  ): WorkspaceType {
    const relations: WorkspaceRelation[] = [];
    if (workspace.ownerId === currentUserId) relations.push(WorkspaceRelation.CREATED);
    if (workspace.members.length > 0) relations.push(WorkspaceRelation.ASSIGNED);

    return {
      id: workspace.id,
      name: workspace.name,
      code: workspace.code,
      taskPrefix: workspace.taskPrefix,
      description: workspace.description,
      isDefault: workspace.isDefault,
      relations,
    };
  }
}
