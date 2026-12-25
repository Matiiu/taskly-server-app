export const DEFAULT_WORKSPACE_NAME = 'My Workspace';
export const DEFAULT_TASK_PREFIX = 'TASK';

// Letters only: the task search reads a code as letters + number, so "A1-12" would never match
export const TASK_PREFIX_PATTERN = /^[A-Z]{2,10}$/;
export const TASK_PREFIX_MESSAGE = 'taskPrefix must have 2 to 10 letters (A-Z)';

/** Days a deleted workspace is kept so it can be recovered. */
export const WORKSPACE_RECOVERY_DAYS = 30;

export const WORKSPACE_CODE_PREFIX = 'WS-';
export const WORKSPACE_CODE_LENGTH = 6;
export const WORKSPACE_CODE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
