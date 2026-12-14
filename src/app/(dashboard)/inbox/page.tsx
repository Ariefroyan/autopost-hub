import { prisma } from "@/lib/prisma";
import type { InboxItemDTO, WorkspaceDTO } from "@/lib/types";
import { InboxClient } from "./InboxClient";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const [items, workspaceRows] = await Promise.all([
    prisma.inboxItem.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        workspace: { select: { id: true, name: true } },
        account: { select: { id: true, platform: true, accountName: true } },
      },
    }),
    prisma.workspace.findMany({ orderBy: { createdAt: "asc" } }),
  ]);

  const initialItems: InboxItemDTO[] = items.map((item) => ({
    id: item.id,
    workspaceId: item.workspaceId,
    platform: item.platform,
    kind: item.kind,
    externalId: item.externalId,
    parentId: item.parentId,
    authorName: item.authorName,
    authorRef: item.authorRef,
    text: item.text,
    contextText: item.contextText,
    status: item.status,
    draftReply: item.draftReply,
    sentReply: item.sentReply,
    assignedTo: item.assignedTo,
    modelUsed: item.modelUsed,
    error: item.error,
    createdAt: item.createdAt.toISOString(),
    workspace: item.workspace,
    account: item.account,
  }));

  const workspaces: WorkspaceDTO[] = workspaceRows.map((workspace) => ({
    id: workspace.id,
    name: workspace.name,
    description: workspace.description,
    apiToken: workspace.apiToken,
    isActive: workspace.isActive,
    createdAt: workspace.createdAt.toISOString(),
  }));

  return <InboxClient initialItems={initialItems} workspaces={workspaces} />;
}
