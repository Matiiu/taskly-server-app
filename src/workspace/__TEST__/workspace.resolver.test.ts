import { CAN_ACTION_KEY } from '@/authorization/decorators/can.decorator';
import { buildResolverSchema } from '@/common/testing/common/factories/gql-schema.factory';
import { createWorkspaceServiceMock } from '@/common/testing/workspace/mocks/workspace-service.mock';
import { WORKSPACE_MESSAGES } from '@/workspace/constants/workspace-messages.constants';
import { WorkspaceResolver } from '@/workspace/workspace.resolver';

describe('WorkspaceResolver', () => {
  it('workspaces returns the service result for the current user', async () => {
    const service = createWorkspaceServiceMock();
    service.findManyByUser.mockResolvedValue([]);
    const resolver = new WorkspaceResolver(service as never);

    await expect(resolver.findMine('user-id-1')).resolves.toEqual([]);
    expect(service.findManyByUser).toHaveBeenCalledWith('user-id-1');
  });

  it('create returns the message and the created workspace', async () => {
    const service = createWorkspaceServiceMock();
    const input = { name: 'Home', taskPrefix: 'HOME' };
    const workspace = { id: 'workspace-id-1', name: 'Home' };
    service.create.mockResolvedValue(workspace);
    const resolver = new WorkspaceResolver(service as never);

    await expect(resolver.create('user-id-1', input)).resolves.toEqual({
      message: WORKSPACE_MESSAGES.CREATED(workspace),
      workspace,
    });
    expect(service.create).toHaveBeenCalledWith('user-id-1', input);
  });

  it.each([
    ['update', 'workspace.update'],
    ['remove', 'workspace.remove'],
  ] as const)('%s is protected by %s', (method, policy) => {
    expect(Reflect.getMetadata(CAN_ACTION_KEY, WorkspaceResolver.prototype[method])).toBe(policy);
  });

  it('update returns the message and the updated workspace', async () => {
    const service = createWorkspaceServiceMock();
    const input = { name: 'Casa' };
    const workspace = { id: 'workspace-id-1', name: 'Casa' };
    service.update.mockResolvedValue(workspace);
    const resolver = new WorkspaceResolver(service as never);

    await expect(resolver.update('user-id-1', workspace.id, input)).resolves.toEqual({
      message: WORKSPACE_MESSAGES.UPDATED(workspace),
      workspace,
    });
    expect(service.update).toHaveBeenCalledWith('user-id-1', workspace.id, input);
  });

  it('remove returns the message and the removed workspace', async () => {
    const service = createWorkspaceServiceMock();
    const workspace = { id: 'workspace-id-1', name: 'Home' };
    service.remove.mockResolvedValue(workspace);
    const resolver = new WorkspaceResolver(service as never);

    await expect(resolver.remove('user-id-1', workspace.id)).resolves.toEqual({
      message: WORKSPACE_MESSAGES.REMOVED(workspace),
      workspace,
    });
    expect(service.remove).toHaveBeenCalledWith('user-id-1', workspace.id);
  });

  it('exposes the workspace query and mutations in the schema', async () => {
    const schema = await buildResolverSchema([WorkspaceResolver]);

    expect(schema.getQueryType()?.getFields()).toHaveProperty('workspaces');
    expect(Object.keys(schema.getMutationType()?.getFields() ?? {})).toEqual(
      expect.arrayContaining(['createWorkspace', 'updateWorkspace', 'removeWorkspace']),
    );
  });
});
