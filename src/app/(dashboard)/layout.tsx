import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/AppShell";
import { WorkspaceProvider } from "@/components/WorkspaceProvider";
import type { WorkspaceDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const rows = await prisma.workspace.findMany({ orderBy: { createdAt: "asc" } });
  const workspaces: WorkspaceDTO[] = rows.map((workspace) => ({
    id: workspace.id,
    name: workspace.name,
    description: workspace.description,
    apiToken: workspace.apiToken,
    isActive: workspace.isActive,
    createdAt: workspace.createdAt.toISOString(),
  }));

  return (
    <WorkspaceProvider workspaces={workspaces}>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}
