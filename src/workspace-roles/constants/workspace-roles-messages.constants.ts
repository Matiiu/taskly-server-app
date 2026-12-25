/** Success messages returned by the workspace roles mutations. */
export const WORKSPACE_ROLE_MESSAGES = {
  CREATED: (name: string) => `Workspace role ${name} created successfully`,
  UPDATED: (name: string) => `Workspace role ${name} updated successfully`,
  REMOVED: (name: string) => `Workspace role ${name} removed successfully`,
} as const;
