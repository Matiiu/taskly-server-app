import type { GraphQLField, GraphQLObjectType, GraphQLSchema } from 'graphql';

import { AuditLogResolver } from '@/audit-log/audit-log.resolver';
import { CAN_ACTION_KEY } from '@/authorization/decorators/can.decorator';
import { buildHistoryEntry } from '@/common/testing/audit-log/factories/audit-log.factory';
import { createAuditLogServiceMock } from '@/common/testing/audit-log/mocks/audit-log-service.mock';
import { buildResolverSchema } from '@/common/testing/common/factories/gql-schema.factory';
import { createPaginationMetaMock } from '@/common/testing/common/mocks/pagination.mock';

const TASK_ID = 'task-id-1';
const WORKSPACE_ID = 'workspace-id-1';

describe('AuditLogResolver', () => {
  const pagination = { page: 2, limit: 5 };
  const history = { entries: [buildHistoryEntry()], meta: createPaginationMetaMock() };
  let resolver: AuditLogResolver;
  let auditLogService: ReturnType<typeof createAuditLogServiceMock>;

  beforeEach(() => {
    auditLogService = createAuditLogServiceMock();
    resolver = new AuditLogResolver(auditLogService as never);
  });

  it.each([
    ['findTaskHistory', 'task.viewHistory'],
    ['findWorkspaceHistory', 'workspace.viewHistory'],
  ] as const)('%s is protected by %s', (method, policy) => {
    expect(Reflect.getMetadata(CAN_ACTION_KEY, AuditLogResolver.prototype[method])).toBe(policy);
  });

  it('findTaskHistory delegates to the service', async () => {
    auditLogService.findTaskHistory.mockResolvedValue(history);

    await expect(resolver.findTaskHistory(TASK_ID, pagination)).resolves.toBe(history);
    expect(auditLogService.findTaskHistory).toHaveBeenCalledWith(TASK_ID, pagination);
  });

  it('findWorkspaceHistory delegates to the service with the filters', async () => {
    const filters = { entityId: TASK_ID };
    auditLogService.findWorkspaceHistory.mockResolvedValue(history);

    await expect(resolver.findWorkspaceHistory(WORKSPACE_ID, pagination, filters)).resolves.toBe(
      history,
    );
    expect(auditLogService.findWorkspaceHistory).toHaveBeenCalledWith(
      WORKSPACE_ID,
      pagination,
      filters,
    );
  });

  describe('schema', () => {
    let schema: GraphQLSchema;

    beforeAll(async () => {
      schema = await buildResolverSchema([AuditLogResolver]);
    });

    const argsOf = (field: GraphQLField<unknown, unknown>) =>
      Object.fromEntries(field.args.map((arg) => [arg.name, arg.type.toString()]));
    const fieldsOf = (type: string) =>
      Object.keys((schema.getType(type) as GraphQLObjectType).getFields());

    it.each([
      [
        'taskHistory',
        'PaginatedHistoryType!',
        { taskId: 'ID!', pagination: 'PaginationArgsInput' },
      ],
      [
        'workspaceHistory',
        'PaginatedHistoryType!',
        {
          workspaceId: 'ID!',
          pagination: 'PaginationArgsInput',
          filters: 'HistoryFiltersInput',
        },
      ],
    ])('exposes the %s query returning %s', (name, returnType, args) => {
      const field = schema.getQueryType()?.getFields()[name];

      expect(field).toBeDefined();
      expect(field!.type.toString()).toBe(returnType);
      expect(argsOf(field!)).toEqual(args);
    });

    it('does not offer the IP address or user agent', () => {
      expect(fieldsOf('HistoryEntryType')).not.toEqual(
        expect.arrayContaining([expect.stringMatching(/ipAddress|userAgent/)]),
      );
    });
  });
});
