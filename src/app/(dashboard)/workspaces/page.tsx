import { prisma } from "@/lib/prisma";
import type { WorkspaceDTO } from "@/lib/types";
import { WorkspacesClient } from "./WorkspacesClient";

export const dynamic = "force-dynamic";

export default async function WorkspacesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const rows = await prisma.workspace.findMany({ orderBy: { createdAt: "asc" } });
  const workspaces: WorkspaceDTO[] = rows.map((workspace) => ({
    id: workspace.id,
    name: workspace.name,
    description: workspace.description,
    apiToken: workspace.apiToken,
    isActive: workspace.isActive,
    createdAt: workspace.createdAt.toISOString(),
  }));

  return <WorkspacesClient initialWorkspaces={workspaces} oauthError={error} />;
}
