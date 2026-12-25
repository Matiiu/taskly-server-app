export const createAuthorizationServiceMock = () => ({
  getPolicy: jest.fn(),
  authorize: jest.fn(),
  assertCanGrant: jest.fn(),
});
