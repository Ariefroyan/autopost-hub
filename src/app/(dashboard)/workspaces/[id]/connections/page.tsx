import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import type { SocialAccountDTO, WorkspaceDTO } from "@/lib/types";
import { ConnectionsClient } from "./ConnectionsClient";

export const dynamic = "force-dynamic";

export default async function ConnectionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ connected?: string; platform?: string; account?: string; error?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;

  const [workspaceRows, accountRows] = await Promise.all([
    prisma.workspace.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.socialAccount.findMany({ where: { workspaceId: id } }),
  ]);

  if (!workspaceRows.some((workspace) => workspace.id === id)) notFound();

  const workspaces: WorkspaceDTO[] = workspaceRows.map((workspace) => ({
    id: workspace.id,
    name: workspace.name,
    description: workspace.description,
    apiToken: workspace.apiToken,
    isActive: workspace.isActive,
    createdAt: workspace.createdAt.toISOString(),
  }));

  const accounts: SocialAccountDTO[] = accountRows.map((account) => ({
    id: account.id,
    platform: account.platform,
    accountName: account.accountName,
    platformId: account.platformId,
    expiresAt: account.expiresAt?.toISOString() ?? null,
  }));

  const workspace = workspaces.find((item) => item.id === id)!;

  return (
    <ConnectionsClient
      workspace={workspace}
      workspaces={workspaces}
      accounts={accounts}
      result={query}
    />
  );
}
