import { buildResolverSchema } from '@/common/testing/common/factories/gql-schema.factory';
import { createWorkspaceServiceMock } from '@/common/testing/workspace/mocks/workspace-service.mock';
import { WorkspaceResolver } from '@/workspace/workspace.resolver';

describe('WorkspaceResolver', () => {
  it('myWorkspaces returns the service result for the current user', async () => {
    const service = createWorkspaceServiceMock();
    service.findManyByUser.mockResolvedValue([]);
    const resolver = new WorkspaceResolver(service as never);

    await expect(resolver.findMine('user-id-1')).resolves.toEqual([]);
    expect(service.findManyByUser).toHaveBeenCalledWith('user-id-1');
  });

  it('exposes myWorkspaces in the schema', async () => {
    const schema = await buildResolverSchema([WorkspaceResolver]);

    expect(schema.getQueryType()?.getFields()).toHaveProperty('myWorkspaces');
  });
});
