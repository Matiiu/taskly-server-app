export const createWorkspaceRolesServiceMock = () => ({
  createDefaultWorkspaceRoles: jest.fn(),
  findMany: jest.fn(),
  findOne: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
  findInWorkspaceOrThrow: jest.fn(),
  toWorkspaceRoleType: jest.fn(),
});
