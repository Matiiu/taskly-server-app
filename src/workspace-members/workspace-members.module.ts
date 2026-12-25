import { Module } from '@nestjs/common';

import { AuthorizationModule } from '@/authorization/authorization.module';
import { JwtAuthModule } from '@/login/jwt-auth.module';
import { TaskAssigneesModule } from '@/task-assignees/task-assignees.module';
import { UsersModule } from '@/users/users.module';
import { WorkspaceMembersRepository } from '@/workspace-members/workspace-members.repository';
import { WorkspaceMembersResolver } from '@/workspace-members/workspace-members.resolver';
import { WorkspaceMembersService } from '@/workspace-members/workspace-members.service';
import { WorkspaceRolesModule } from '@/workspace-roles/workspace-roles.module';
import { WorkspaceModule } from '@/workspace/workspace.module';

@Module({
  imports: [
    JwtAuthModule,
    AuthorizationModule,
    UsersModule,
    WorkspaceModule,
    WorkspaceRolesModule,
    TaskAssigneesModule,
  ],
  providers: [WorkspaceMembersService, WorkspaceMembersResolver, WorkspaceMembersRepository],
  exports: [WorkspaceMembersService],
})
export class WorkspaceMembersModule {}
