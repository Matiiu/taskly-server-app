import { GraphQLField, GraphQLSchema } from 'graphql';

import { CAN_ACTION_KEY } from '@/authorization/decorators/can.decorator';
import { WorkspaceMembersResolver } from '@/workspace-members/workspace-members.resolver';
import { WORKSPACE_MEMBER_MESSAGES } from '@/workspace-members/constants/workspace-members-messages.constants';
import { buildResolverSchema } from '@/common/testing/common/factories/gql-schema.factory';
import { createPaginationMetaMock } from '@/common/testing/common/mocks/pagination.mock';
import { buildMemberType } from '@/common/testing/workspace-members/factories/workspace-members.factory';
import { createWorkspaceMembersServiceMock } from '@/common/testing/workspace-members/mocks/workspace-members-service.mock';

const WORKSPACE_ID = 'workspace-id-1';
const ACTOR_ID = 'user-id-1';

describe('WorkspaceMembersResolver', () => {
  const member = buildMemberType();
  let resolver: WorkspaceMembersResolver;
  let membersService: ReturnType<typeof createWorkspaceMembersServiceMock>;

  beforeEach(() => {
    membersService = createWorkspaceMembersServiceMock();
    resolver = new WorkspaceMembersResolver(membersService as never);
  });

  it.each([
    ['findMany', 'workspaceMember.view'],
    ['add', 'workspaceMember.add'],
    ['remove', 'workspaceMember.remove'],
    ['leave', 'workspaceMember.leave'],
  ] as const)('%s is protected by %s', (method, policy) => {
    expect(Reflect.getMetadata(CAN_ACTION_KEY, WorkspaceMembersResolver.prototype[method])).toBe(
      policy,
    );
  });

  it('findMany delegates to the service with the pagination and both filters', async () => {
    const pagination = { page: 2, limit: 5 };
    const expected = { members: [member], meta: createPaginationMetaMock() };
    membersService.findMany.mockResolvedValue(expected);

    await expect(resolver.findMany(WORKSPACE_ID, pagination, 'jane', 'lead')).resolves.toBe(
      expected,
    );
    expect(membersService.findMany).toHaveBeenCalledWith(WORKSPACE_ID, pagination, 'jane', 'lead');
  });

  it('findMany sends null filters by default', async () => {
    await resolver.findMany(WORKSPACE_ID);

    expect(membersService.findMany).toHaveBeenCalledWith(WORKSPACE_ID, undefined, null, null);
  });

  it('add returns the message and the new member', async () => {
    const input = { userId: member.user.id, roleId: member.role.id };
    membersService.add.mockResolvedValue(member);

    await expect(resolver.add(ACTOR_ID, WORKSPACE_ID, input)).resolves.toEqual({
      message: WORKSPACE_MEMBER_MESSAGES.ADDED(member.user.code),
      member,
    });
    expect(membersService.add).toHaveBeenCalledWith(ACTOR_ID, WORKSPACE_ID, input);
  });

  it('remove returns the message and the removed member', async () => {
    membersService.remove.mockResolvedValue(member);

    await expect(resolver.remove(ACTOR_ID, WORKSPACE_ID, member.user.id)).resolves.toEqual({
      message: WORKSPACE_MEMBER_MESSAGES.REMOVED(member.user.code),
      member,
    });
    expect(membersService.remove).toHaveBeenCalledWith(ACTOR_ID, WORKSPACE_ID, member.user.id);
  });

  it('leave takes the current user out and returns them', async () => {
    membersService.leave.mockResolvedValue(member);

    await expect(resolver.leave(member.user.id, WORKSPACE_ID)).resolves.toEqual({
      message: WORKSPACE_MEMBER_MESSAGES.LEFT,
      member,
    });
    expect(membersService.leave).toHaveBeenCalledWith(member.user.id, WORKSPACE_ID);
  });

  describe('schema', () => {
    let schema: GraphQLSchema;

    beforeAll(async () => {
      schema = await buildResolverSchema([WorkspaceMembersResolver]);
    });

    const argsOf = (field: GraphQLField<unknown, unknown>) =>
      Object.fromEntries(field.args.map((arg) => [arg.name, arg.type.toString()]));

    it('exposes the workspaceMembers query', () => {
      const field = schema.getQueryType()?.getFields()['workspaceMembers'];

      expect(field).toBeDefined();
      expect(field!.type.toString()).toBe('PaginatedWorkspaceMembersType!');
      expect(argsOf(field!)).toEqual({
        workspaceId: 'ID!',
        pagination: 'PaginationArgsInput',
        search: 'String',
        roleName: 'String',
      });
    });

    it.each([
      [
        'addWorkspaceMember',
        'AddWorkspaceMemberPayload!',
        { workspaceId: 'ID!', input: 'AddWorkspaceMemberInput!' },
      ],
      [
        'removeWorkspaceMember',
        'RemoveWorkspaceMemberPayload!',
        { workspaceId: 'ID!', userId: 'ID!' },
      ],
      ['leaveWorkspace', 'LeaveWorkspacePayload!', { workspaceId: 'ID!' }],
    ])('exposes the %s mutation returning %s', (name, returnType, args) => {
      const field = schema.getMutationType()?.getFields()[name];

      expect(field).toBeDefined();
      expect(field!.type.toString()).toBe(returnType);
      expect(argsOf(field!)).toEqual(args);
    });
  });
});
