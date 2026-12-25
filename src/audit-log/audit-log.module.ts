import { Global, Module } from '@nestjs/common';

import { AuditLogService } from '@/audit-log/audit-log.service';
import { AuditLogRepository } from '@/audit-log/audit-log.repository';
import { AuditLogResolver } from '@/audit-log/audit-log.resolver';
import { AuditLogListener } from '@/audit-log/audit-log.listener';
import { AuthorizationModule } from '@/authorization/authorization.module';
import { JwtAuthModule } from '@/login/jwt-auth.module';

@Global()
@Module({
  imports: [JwtAuthModule, AuthorizationModule],
  providers: [AuditLogService, AuditLogResolver, AuditLogRepository, AuditLogListener],
  exports: [AuditLogService],
})
export class AuditLogModule {}
