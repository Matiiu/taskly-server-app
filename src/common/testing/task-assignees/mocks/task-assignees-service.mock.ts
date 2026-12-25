export const createTaskAssigneesServiceMock = () => ({
  create: jest.fn(),
  findMany: jest.fn(),
  remove: jest.fn(),
  leave: jest.fn(),
  removeAllInWorkspace: jest.fn(),
});
