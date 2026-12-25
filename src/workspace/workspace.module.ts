import { Module } from '@nestjs/common';

import { JwtAuthModule } from '@/login/jwt-auth.module';
import { WorkspaceResolver } from '@/workspace/workspace.resolver';
import { WorkspaceService } from '@/workspace/workspace.service';
import { WorkspaceRepository } from '@/workspace/workspace.repository';

@Module({
  imports: [JwtAuthModule],
  providers: [WorkspaceService, WorkspaceResolver, WorkspaceRepository],
  exports: [WorkspaceService],
})
export class WorkspaceModule {}
