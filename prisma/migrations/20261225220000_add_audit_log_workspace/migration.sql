-- AlterTable
ALTER TABLE "AuditLog" ADD COLUMN "workspaceId" TEXT;

-- Fill in the existing logs. Those of statuses, categories and roles deleted since then stay empty.
UPDATE "AuditLog" SET "workspaceId" = "entityId" WHERE "entity" IN ('Workspace', 'WorkspaceMember');

UPDATE "AuditLog" AS log SET "workspaceId" = task."workspaceId"
FROM "Task" AS task
WHERE log."entity" IN ('Task', 'TaskAssignee') AND task."id" = log."entityId";

UPDATE "AuditLog" AS log SET "workspaceId" = task."workspaceId"
FROM "Comment" AS comment JOIN "Task" AS task ON task."id" = comment."taskId"
WHERE log."entity" = 'Comment' AND comment."id" = log."entityId";

UPDATE "AuditLog" AS log SET "workspaceId" = status."workspaceId"
FROM "Status" AS status WHERE log."entity" = 'Status' AND status."id" = log."entityId";

UPDATE "AuditLog" AS log SET "workspaceId" = category."workspaceId"
FROM "Category" AS category WHERE log."entity" = 'Category' AND category."id" = log."entityId";

UPDATE "AuditLog" AS log SET "workspaceId" = role."workspaceId"
FROM "TaskRole" AS role WHERE log."entity" = 'TaskRole' AND role."id" = log."entityId";

UPDATE "AuditLog" AS log SET "workspaceId" = role."workspaceId"
FROM "WorkspaceRole" AS role WHERE log."entity" = 'WorkspaceRole' AND role."id" = log."entityId";

-- CreateIndex
CREATE INDEX "AuditLog_workspaceId_createdAt_idx" ON "AuditLog"("workspaceId", "createdAt");
