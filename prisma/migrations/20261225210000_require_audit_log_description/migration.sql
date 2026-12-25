-- Some older logs have no description: use the action name so the column can be required.
UPDATE "AuditLog" SET "description" = "action"::text WHERE "description" IS NULL;

-- AlterTable
ALTER TABLE "AuditLog" ALTER COLUMN "description" SET NOT NULL;
