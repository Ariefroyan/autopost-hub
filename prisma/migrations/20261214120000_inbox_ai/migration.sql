-- CreateTable
CREATE TABLE "AiProvider" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "label" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'OPENAI_COMPAT',
    "baseUrl" TEXT NOT NULL,
    "apiKey" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "temperature" REAL NOT NULL DEFAULT 0.2,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "InboxItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspaceId" TEXT NOT NULL,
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
    CONSTRAINT "InboxItem_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Workspace" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "apiToken" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "replyMode" TEXT NOT NULL DEFAULT 'TEMPLATE',
    "replyTemplate" TEXT,
    "replyInstructions" TEXT,
    "replyStaff" TEXT,
    "aiProviderId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Workspace_aiProviderId_fkey" FOREIGN KEY ("aiProviderId") REFERENCES "AiProvider" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Workspace" ("apiToken", "createdAt", "description", "id", "isActive", "name") SELECT "apiToken", "createdAt", "description", "id", "isActive", "name" FROM "Workspace";
DROP TABLE "Workspace";
ALTER TABLE "new_Workspace" RENAME TO "Workspace";
CREATE UNIQUE INDEX "Workspace_apiToken_key" ON "Workspace"("apiToken");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "InboxItem_workspaceId_status_createdAt_idx" ON "InboxItem"("workspaceId", "status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "InboxItem_workspaceId_platform_externalId_key" ON "InboxItem"("workspaceId", "platform", "externalId");

