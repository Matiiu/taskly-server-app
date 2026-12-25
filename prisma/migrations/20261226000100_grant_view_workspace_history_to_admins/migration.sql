-- The default Admin role of every existing workspace. New workspaces get it when they are created.
-- In its own migration: PostgreSQL can't use a new enum value in the transaction that adds it.
UPDATE "WorkspaceRole"
SET "permissions" = array_append("permissions", 'VIEW_WORKSPACE_HISTORY'::"WorkspacePermission")
WHERE "isSystem" AND "name" = 'Admin' AND NOT ('VIEW_WORKSPACE_HISTORY' = ANY ("permissions"));
