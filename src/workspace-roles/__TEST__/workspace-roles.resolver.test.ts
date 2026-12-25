import { Test, TestingModule } from '@nestjs/testing';
import { GraphQLField, GraphQLSchema } from 'graphql';

import { JwtAuthGuard } from '@/login/guards/jwt-auth.guard';
import { PolicyGuard } from '@/authorization/guards/policy.guard';
import { WorkspaceRolesResolver } from '@/workspace-roles/workspace-roles.resolver';
import { WorkspaceRolesService } from '@/workspace-roles/workspace-roles.service';
import { WORKSPACE_ROLE_MESSAGES } from '@/workspace-roles/constants/workspace-roles-messages.constants';
import { buildResolverSchema } from '@/common/testing/common/factories/gql-schema.factory';
import { createPaginationMetaMock } from '@/common/testing/common/mocks/pagination.mock';
import { buildWorkspaceRole } from '@/common/testing/workspace-roles/factories/workspace-roles.factory';
import { createWorkspaceRolesServiceMock } from '@/common/testing/workspace-roles/mocks/workspace-roles-service.mock';

const WORKSPACE_ID = 'workspace-id-1';
const USER_ID = 'user-id-1';

describe('WorkspaceRolesResolver', () => {
  let resolver: WorkspaceRolesResolver;
  let workspaceRolesServiceMock: ReturnType<typeof createWorkspaceRolesServiceMock>;

  beforeEach(async () => {
    workspaceRolesServiceMock = createWorkspaceRolesServiceMock();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkspaceRolesResolver,
        { provide: WorkspaceRolesService, useValue: workspaceRolesServiceMock },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PolicyGuard)
      .useValue({ canActivate: () => true })
      .compile();

    resolver = module.get(WorkspaceRolesResolver);
  });

  describe('findMany', () => {
    it('delegates to the service with the workspace, pagination and search', async () => {
      const pagination = { page: 2, limit: 5 };
      const expected = { workspaceRoles: [buildWorkspaceRole()], meta: createPaginationMetaMock() };
      workspaceRolesServiceMock.findMany.mockResolvedValue(expected);

      const result = await resolver.findMany(WORKSPACE_ID, pagination, 'lead');

      expect(result).toBe(expected);
      expect(workspaceRolesServiceMock.findMany).toHaveBeenCalledWith(
        WORKSPACE_ID,
        pagination,
        'lead',
      );
    });

    it('sends a null search by default', async () => {
      await resolver.findMany(WORKSPACE_ID);

      expect(workspaceRolesServiceMock.findMany).toHaveBeenCalledWith(
        WORKSPACE_ID,
        undefined,
        null,
      );
    });
  });

  it('findOne delegates to the service', async () => {
    const workspaceRole = buildWorkspaceRole();
    workspaceRolesServiceMock.findOne.mockResolvedValue(workspaceRole);

    await expect(resolver.findOne(WORKSPACE_ID, workspaceRole.id)).resolves.toBe(workspaceRole);
    expect(workspaceRolesServiceMock.findOne).toHaveBeenCalledWith(WORKSPACE_ID, workspaceRole.id);
  });

  it('create returns the message and the created workspace role', async () => {
    const workspaceRole = buildWorkspaceRole();
    const input = { name: workspaceRole.name, permissions: workspaceRole.permissions };
    workspaceRolesServiceMock.create.mockResolvedValue(workspaceRole);

    const result = await resolver.create(USER_ID, WORKSPACE_ID, input);

    expect(result).toEqual({
      message: WORKSPACE_ROLE_MESSAGES.CREATED(workspaceRole.name),
      workspaceRole,
    });
    expect(workspaceRolesServiceMock.create).toHaveBeenCalledWith(WORKSPACE_ID, USER_ID, input);
  });

  it('update returns the message and the updated workspace role', async () => {
    const workspaceRole = buildWorkspaceRole({ name: 'Lead' });
    const input = { name: 'Lead' };
    workspaceRolesServiceMock.update.mockResolvedValue(workspaceRole);

    const result = await resolver.update(USER_ID, WORKSPACE_ID, workspaceRole.id, input);

    expect(result).toEqual({
      message: WORKSPACE_ROLE_MESSAGES.UPDATED(workspaceRole.name),
      workspaceRole,
    });
    expect(workspaceRolesServiceMock.update).toHaveBeenCalledWith(
      WORKSPACE_ID,
      USER_ID,
      workspaceRole.id,
      input,
    );
  });

  it('remove returns the message and the removed workspace role', async () => {
    const workspaceRole = buildWorkspaceRole();
    workspaceRolesServiceMock.remove.mockResolvedValue(workspaceRole);

    const result = await resolver.remove(USER_ID, WORKSPACE_ID, workspaceRole.id);

    expect(result).toEqual({
      message: WORKSPACE_ROLE_MESSAGES.REMOVED(workspaceRole.name),
      workspaceRole,
    });
    expect(workspaceRolesServiceMock.remove).toHaveBeenCalledWith(
      WORKSPACE_ID,
      USER_ID,
      workspaceRole.id,
    );
  });

  describe('schema', () => {
    let schema: GraphQLSchema;

    beforeAll(async () => {
      schema = await buildResolverSchema([WorkspaceRolesResolver]);
    });

    const argsOf = (field: GraphQLField<unknown, unknown>) =>
      Object.fromEntries(field.args.map((arg) => [arg.name, arg.type.toString()]));

    it.each([
      [
        'workspaceRoles',
        'PaginatedWorkspaceRolesType!',
        { workspaceId: 'ID!', pagination: 'PaginationArgsInput', search: 'String' },
      ],
      ['workspaceRole', 'WorkspaceRoleType!', { workspaceId: 'ID!', id: 'ID!' }],
    ])('exposes the %s query returning %s', (name, returnType, args) => {
      const field = schema.getQueryType()?.getFields()[name];

      expect(field).toBeDefined();
      expect(field!.type.toString()).toBe(returnType);
      expect(argsOf(field!)).toEqual(args);
    });

    it.each([
      [
        'createWorkspaceRole',
        'CreateWorkspaceRolePayload!',
        { workspaceId: 'ID!', input: 'CreateWorkspaceRoleInput!' },
      ],
      [
        'updateWorkspaceRole',
        'UpdateWorkspaceRolePayload!',
        { workspaceId: 'ID!', id: 'ID!', input: 'UpdateWorkspaceRoleInput!' },
      ],
      ['removeWorkspaceRole', 'RemoveWorkspaceRolePayload!', { workspaceId: 'ID!', id: 'ID!' }],
    ])('exposes the %s mutation returning %s', (name, returnType, args) => {
      const field = schema.getMutationType()?.getFields()[name];

      expect(field).toBeDefined();
      expect(field!.type.toString()).toBe(returnType);
      expect(argsOf(field!)).toEqual(args);
    });

    it('mutation payloads return the message and the workspace role', () => {
      const payload = schema.getType('CreateWorkspaceRolePayload');
      const fields = (payload as unknown as { getFields(): Record<string, unknown> }).getFields();

      expect(Object.keys(fields)).toEqual(expect.arrayContaining(['message', 'workspaceRole']));
    });
  });
});
