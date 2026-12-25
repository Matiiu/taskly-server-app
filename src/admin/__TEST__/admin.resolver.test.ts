import type { GraphQLField, GraphQLSchema } from 'graphql';
import { GUARDS_METADATA } from '@nestjs/common/constants';

import { AdminResolver } from '@/admin/admin.resolver';
import { AdminGuard } from '@/admin/guards/admin.guard';
import { createAdminServiceMock } from '@/common/testing/admin/mocks/admin-service.mock';
import { buildAuditLogEntry } from '@/common/testing/audit-log/factories/audit-log.factory';
import { buildResolverSchema } from '@/common/testing/common/factories/gql-schema.factory';
import { createPaginationMetaMock } from '@/common/testing/common/mocks/pagination.mock';
import { buildSafeUser } from '@/common/testing/users/factories/users.factory';
import { JwtAuthGuard } from '@/login/guards/jwt-auth.guard';

describe('AdminResolver', () => {
  const actor = buildSafeUser({ role: 'ADMIN' });
  const pagination = { page: 2, limit: 5 };
  let resolver: AdminResolver;
  let adminService: ReturnType<typeof createAdminServiceMock>;

  beforeEach(() => {
    adminService = createAdminServiceMock();
    resolver = new AdminResolver(adminService as never);
  });

  it('protects every operation: first the session, then the role', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, AdminResolver)).toEqual([JwtAuthGuard, AdminGuard]);
  });

  it('findUsers delegates to the service', async () => {
    const expected = { users: [], meta: createPaginationMetaMock() };
    adminService.findUsers.mockResolvedValue(expected);

    await expect(resolver.findUsers(actor, pagination)).resolves.toBe(expected);
    expect(adminService.findUsers).toHaveBeenCalledWith(actor, pagination, undefined);
  });

  it('findAuditLogs delegates to the service with the filters', async () => {
    const filters = { workspaceId: 'workspace-id-1' };
    const expected = { auditLogs: [buildAuditLogEntry()], meta: createPaginationMetaMock() };
    adminService.findAuditLogs.mockResolvedValue(expected);

    await expect(resolver.findAuditLogs(actor, pagination, filters)).resolves.toBe(expected);
    expect(adminService.findAuditLogs).toHaveBeenCalledWith(actor, pagination, filters);
  });

  describe('schema', () => {
    let schema: GraphQLSchema;

    beforeAll(async () => {
      schema = await buildResolverSchema([AdminResolver]);
    });

    const argsOf = (field: GraphQLField<unknown, unknown>) =>
      Object.fromEntries(field.args.map((arg) => [arg.name, arg.type.toString()]));

    it.each([
      [
        'users',
        'PaginatedAdminUsersType!',
        { pagination: 'PaginationArgsInput', filters: 'AdminUsersFiltersInput' },
      ],
      [
        'auditLogs',
        'PaginatedAuditLogsType!',
        { pagination: 'PaginationArgsInput', filters: 'AuditLogsFiltersInput' },
      ],
    ])('exposes the %s query returning %s', (name, returnType, args) => {
      const field = schema.getQueryType()?.getFields()[name];

      expect(field).toBeDefined();
      expect(field!.type.toString()).toBe(returnType);
      expect(argsOf(field!)).toEqual(args);
    });
  });
});
