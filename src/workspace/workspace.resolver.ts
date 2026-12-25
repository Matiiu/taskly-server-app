import { UseGuards } from '@nestjs/common';
import { Query, Resolver } from '@nestjs/graphql';

import { CurrentUser } from '@/login/decorators/current-user.decorator';
import { JwtAuthGuard } from '@/login/guards/jwt-auth.guard';
import { WorkspaceType } from '@/workspace/entities/workspace.type';
import { WorkspaceService } from '@/workspace/workspace.service';
import type { User } from 'generated/prisma/client';

@Resolver()
@UseGuards(JwtAuthGuard)
export class WorkspaceResolver {
  constructor(private readonly workspaceService: WorkspaceService) {}

  @Query(() => [WorkspaceType], { name: 'myWorkspaces' })
  findMine(@CurrentUser('id') userId: User['id']): Promise<WorkspaceType[]> {
    return this.workspaceService.findManyByUser(userId);
  }
}
