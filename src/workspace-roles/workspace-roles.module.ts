import { Module } from '@nestjs/common';

import { JwtAuthModule } from '@/login/jwt-auth.module';
import { AuthorizationModule } from '@/authorization/authorization.module';
import { WorkspaceRolesResolver } from '@/workspace-roles/workspace-roles.resolver';
import { WorkspaceRolesService } from '@/workspace-roles/workspace-roles.service';
import { WorkspaceRolesRepository } from '@/workspace-roles/workspace-roles.repository';
import { WorkspaceRolesListener } from '@/workspace-roles/workspace-roles.listener';

@Module({
  imports: [JwtAuthModule, AuthorizationModule],
  providers: [
    WorkspaceRolesService,
    WorkspaceRolesResolver,
    WorkspaceRolesRepository,
    WorkspaceRolesListener,
  ],
  exports: [WorkspaceRolesService],
})
export class WorkspaceRolesModule {}
