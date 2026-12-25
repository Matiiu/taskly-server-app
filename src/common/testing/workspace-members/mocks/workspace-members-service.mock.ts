export const createWorkspaceMembersServiceMock = () => ({
  findMany: jest.fn(),
  add: jest.fn(),
  remove: jest.fn(),
  leave: jest.fn(),
});
