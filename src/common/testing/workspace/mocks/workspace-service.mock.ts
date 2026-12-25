export const createWorkspaceServiceMock = () => ({
  createDefault: jest.fn(),
  notifyCreated: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
  findByIdOrThrow: jest.fn(),
  findManyByUser: jest.fn(),
  reserveTaskSequence: jest.fn(),
});
