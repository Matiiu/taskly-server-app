import { Module } from '@nestjs/common';

import { AdminRepository } from '@/admin/admin.repository';
import { AdminResolver } from '@/admin/admin.resolver';
import { AdminService } from '@/admin/admin.service';
import { AdminGuard } from '@/admin/guards/admin.guard';
import { AuditLogModule } from '@/audit-log/audit-log.module';
import { JwtAuthModule } from '@/login/jwt-auth.module';

@Module({
  imports: [JwtAuthModule, AuditLogModule],
  providers: [AdminResolver, AdminService, AdminRepository, AdminGuard],
  exports: [AdminService],
})
export class AdminModule {}
