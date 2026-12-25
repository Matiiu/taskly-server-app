export const createAuditLogServiceMock = () => ({
  logAction: jest.fn(),
  findTaskHistory: jest.fn(),
  findWorkspaceHistory: jest.fn(),
  findMany: jest.fn(),
});
