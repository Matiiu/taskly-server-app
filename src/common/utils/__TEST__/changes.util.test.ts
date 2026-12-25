import { changedFields, pickChanges } from '@/common/utils/changes.util';

describe('changes.util', () => {
  type Task = {
    title: string;
    dueDate: Date | null;
    status: { id: string; name: string } | null;
    permissions: string[];
  };
  /** New objects every time, as two database reads return them. */
  const buildTask = (overrides: Partial<Task> = {}): Task => ({
    title: 'Write tests',
    dueDate: new Date('2027-01-01'),
    status: { id: 's1', name: 'Pending' },
    permissions: ['TASK_CREATE', 'TASK_UPDATE'],
    ...overrides,
  });
  const task = buildTask();

  describe('changedFields', () => {
    it('returns nothing when dates, objects and lists have the same values', () => {
      expect(changedFields(task, buildTask())).toEqual([]);
    });

    it.each([
      ['title', { title: 'Other' }],
      ['dueDate', { dueDate: new Date('2027-01-02') }],
      ['status', { status: { id: 's2', name: 'Done' } }],
      ['permissions', { permissions: ['TASK_CREATE'] }],
    ])('detects a change in %s', (field, change) => {
      expect(changedFields(task, buildTask(change))).toEqual([field]);
    });

    it('detects a field that only one of the objects has', () => {
      expect(changedFields<{ a?: number; b?: number }>({ a: 1 }, { b: 2 })).toEqual(['a', 'b']);
    });
  });

  describe('pickChanges', () => {
    it('keeps only the old and new values of the changed fields', () => {
      const after = buildTask({ title: 'Other', status: null });

      expect(pickChanges(task, after)).toEqual({
        before: { title: task.title, status: task.status },
        after: { title: 'Other', status: null },
      });
    });

    it('returns empty objects when nothing changed', () => {
      expect(pickChanges(task, buildTask())).toEqual({ before: {}, after: {} });
    });
  });
});
