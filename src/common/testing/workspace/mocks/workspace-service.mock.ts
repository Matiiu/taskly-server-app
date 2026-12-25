export const createWorkspaceServiceMock = () => ({
  createDefault: jest.fn(),
  notifyCreated: jest.fn(),
  findManyByUser: jest.fn(),
});
