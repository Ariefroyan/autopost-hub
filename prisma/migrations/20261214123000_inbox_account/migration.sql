-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_InboxItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspaceId" TEXT NOT NULL,
    "accountId" TEXT,
    "platform" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "parentId" TEXT,
    "authorName" TEXT,
    "authorRef" TEXT,
    "text" TEXT NOT NULL,
    "contextText" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "draftReply" TEXT,
    "sentReply" TEXT,
    "assignedTo" TEXT,
    "modelUsed" TEXT,
    "error" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "InboxItem_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "InboxItem_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "SocialAccount" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_InboxItem" ("assignedTo", "authorName", "authorRef", "contextText", "createdAt", "draftReply", "error", "externalId", "id", "kind", "modelUsed", "parentId", "platform", "sentReply", "status", "text", "updatedAt", "workspaceId") SELECT "assignedTo", "authorName", "authorRef", "contextText", "createdAt", "draftReply", "error", "externalId", "id", "kind", "modelUsed", "parentId", "platform", "sentReply", "status", "text", "updatedAt", "workspaceId" FROM "InboxItem";
DROP TABLE "InboxItem";
ALTER TABLE "new_InboxItem" RENAME TO "InboxItem";
CREATE INDEX "InboxItem_workspaceId_status_createdAt_idx" ON "InboxItem"("workspaceId", "status", "createdAt");
CREATE UNIQUE INDEX "InboxItem_workspaceId_platform_externalId_key" ON "InboxItem"("workspaceId", "platform", "externalId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

