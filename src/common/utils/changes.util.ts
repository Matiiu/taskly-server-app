import { isDeepStrictEqual } from 'node:util';

/** Names of the fields whose value is different, e.g. `['title', 'dueDate']`. */
export function changedFields<T extends object>(before: T, after: T): (keyof T)[] {
  const fields = Object.keys({ ...before, ...after }) as (keyof T)[];
  return fields.filter((field) => !isDeepStrictEqual(before[field], after[field]));
}

/** Both objects reduced to the fields whose value is different. */
export function pickChanges<T extends object>(
  before: T,
  after: T,
): { before: Partial<T>; after: Partial<T> } {
  const changes: { before: Partial<T>; after: Partial<T> } = { before: {}, after: {} };

  for (const field of changedFields(before, after)) {
    changes.before[field] = before[field];
    changes.after[field] = after[field];
  }

  return changes;
}
