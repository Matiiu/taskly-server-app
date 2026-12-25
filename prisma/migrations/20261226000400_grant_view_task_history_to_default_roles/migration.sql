-- The default task roles of every existing workspace. Custom roles are left for each workspace to decide.
-- In its own migration: PostgreSQL can't use a new enum value in the transaction that adds it.
UPDATE "TaskRole"
SET "permissions" = array_append("permissions", 'VIEW_TASK_HISTORY'::"TaskPermission")
WHERE "isSystem" AND NOT ('VIEW_TASK_HISTORY' = ANY ("permissions"));
