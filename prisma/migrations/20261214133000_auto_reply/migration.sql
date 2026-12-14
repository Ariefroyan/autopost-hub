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
    "autoReply" BOOLEAN NOT NULL DEFAULT false,
    "aiProviderId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Workspace_aiProviderId_fkey" FOREIGN KEY ("aiProviderId") REFERENCES "AiProvider" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Workspace" ("aiProviderId", "apiToken", "createdAt", "description", "id", "isActive", "name", "replyInstructions", "replyMode", "replyStaff", "replyTemplate") SELECT "aiProviderId", "apiToken", "createdAt", "description", "id", "isActive", "name", "replyInstructions", "replyMode", "replyStaff", "replyTemplate" FROM "Workspace";
DROP TABLE "Workspace";
ALTER TABLE "new_Workspace" RENAME TO "Workspace";
CREATE UNIQUE INDEX "Workspace_apiToken_key" ON "Workspace"("apiToken");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

