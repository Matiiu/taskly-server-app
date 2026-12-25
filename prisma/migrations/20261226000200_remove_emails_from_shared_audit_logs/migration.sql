-- Older logs of members and assignees kept the person's email. Other people can now read those logs,
-- so remove it. Logs of the user's own account ("entity" = 'User') are only for admins and stay as they are.
UPDATE "AuditLog"
SET "before" = "before" #- '{member,email}' #- '{unassignedUser,email}'
WHERE "entity" IN ('WorkspaceMember', 'TaskAssignee') AND jsonb_typeof("before") = 'object';

UPDATE "AuditLog"
SET "after" = "after" #- '{member,email}' #- '{assignedUser,email}'
WHERE "entity" IN ('WorkspaceMember', 'TaskAssignee') AND jsonb_typeof("after") = 'object';
