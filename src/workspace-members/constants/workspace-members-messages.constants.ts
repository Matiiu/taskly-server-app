/** Success messages returned by the workspace members mutations. */
export const WORKSPACE_MEMBER_MESSAGES = {
  ADDED: (code: string) => `Member ${code} added successfully`,
  REMOVED: (code: string) => `Member ${code} removed successfully`,
  LEFT: 'You left the workspace successfully',
} as const;
