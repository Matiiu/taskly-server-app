import type { Task, Workspace } from 'generated/prisma/client';

type TaskCodeParts = Pick<Task, 'sequenceNumber'> & { workspace: Pick<Workspace, 'taskPrefix'> };

/** The code people see, e.g. "TASK-12". */
export function toTaskCode({ sequenceNumber, workspace }: TaskCodeParts): string {
  return `${workspace.taskPrefix}-${sequenceNumber}`;
}
