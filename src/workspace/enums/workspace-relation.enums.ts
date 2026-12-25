export const WorkspaceRelation = {
  CREATED: 'CREATED',
  ASSIGNED: 'ASSIGNED',
} as const;

export type WorkspaceRelation = (typeof WorkspaceRelation)[keyof typeof WorkspaceRelation];
