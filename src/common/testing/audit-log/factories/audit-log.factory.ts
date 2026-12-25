import type { AuditLogEntry, HistoryEntry } from '@/audit-log/audit-log.repository';

/** A log as the people of a workspace see it. */
export const buildHistoryEntry = (overrides: Partial<HistoryEntry> = {}): HistoryEntry => ({
  id: 'log-id-1',
  action: 'UPDATE_TASK',
  entity: 'Task',
  entityId: 'task-id-1',
  description: 'Task "Old" was updated: title',
  before: { title: 'Old' },
  after: { title: 'New' },
  createdAt: new Date('2024-01-01'),
  user: {
    id: 'user-id-1',
    code: '@johndoe',
    name: 'John',
    firstSurname: 'Doe',
    secondSurname: null,
  },
  ...overrides,
});

/** The whole log, as only admins see it. */
export const buildAuditLogEntry = (overrides: Partial<AuditLogEntry> = {}): AuditLogEntry => ({
  ...buildHistoryEntry(),
  workspaceId: 'workspace-id-1',
  ipAddress: '203.0.113.7',
  userAgent: 'Taskly/1.0',
  ...overrides,
});
