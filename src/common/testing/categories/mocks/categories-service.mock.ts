export const createCategoriesServiceMock = () => ({
  findMany: jest.fn(),
  findOrCreate: jest.fn(),
  updateColor: jest.fn(),
  remove: jest.fn(),
});
