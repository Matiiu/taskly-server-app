-- Task numbers now come from "lastTaskSequence": start it after the highest number already used.
UPDATE "Workspace" AS w
SET "lastTaskSequence" = t."maxSequence"
FROM (
  SELECT "workspaceId", MAX("sequenceNumber") AS "maxSequence"
  FROM "Task"
  GROUP BY "workspaceId"
) AS t
WHERE t."workspaceId" = w."id" AND w."lastTaskSequence" < t."maxSequence";
