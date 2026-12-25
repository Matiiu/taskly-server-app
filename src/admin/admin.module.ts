import { Module } from '@nestjs/common';

import { AdminResolver } from '@/admin/admin.resolver';
import { AdminService } from '@/admin/admin.service';
import { AdminGuard } from '@/admin/guards/admin.guard';
import { AuditLogModule } from '@/audit-log/audit-log.module';
import { JwtAuthModule } from '@/login/jwt-auth.module';
import { UsersModule } from '@/users/users.module';

@Module({
  imports: [JwtAuthModule, UsersModule, AuditLogModule],
  providers: [AdminResolver, AdminService, AdminGuard],
  exports: [AdminService],
})
export class AdminModule {}
