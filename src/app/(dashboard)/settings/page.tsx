import { prisma } from "@/lib/prisma";
import { decryptToken } from "@/lib/crypto";
import type { AiProviderDTO, WorkspaceDTO } from "@/lib/types";
import { SettingsClient } from "./SettingsClient";

export const dynamic = "force-dynamic";

function masked(apiKey: string) {
  return apiKey.length <= 4 ? "••••" : `••••${apiKey.slice(-4)}`;
}

export default async function SettingsPage() {
  const [providers, workspaces] = await Promise.all([
    prisma.aiProvider.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.workspace.findMany({ orderBy: { createdAt: "asc" } }),
  ]);

  const providerDTOs: AiProviderDTO[] = providers.map((provider) => ({
    id: provider.id,
    label: provider.label,
    kind: provider.kind,
    baseUrl: provider.baseUrl,
    model: provider.model,
    temperature: provider.temperature,
    isActive: provider.isActive,
    apiKeyMasked: masked(decryptToken(provider.apiKey)),
    updatedAt: provider.updatedAt.toISOString(),
  }));

  const workspaceDTOs: WorkspaceDTO[] = workspaces.map((workspace) => ({
    id: workspace.id,
    name: workspace.name,
    description: workspace.description,
    apiToken: workspace.apiToken,
    isActive: workspace.isActive,
    createdAt: workspace.createdAt.toISOString(),
    replyMode: workspace.replyMode,
    replyTemplate: workspace.replyTemplate,
    replyInstructions: workspace.replyInstructions,
    replyStaff: workspace.replyStaff,
    autoReply: workspace.autoReply,
    aiProviderId: workspace.aiProviderId,
  }));

  return <SettingsClient initialProviders={providerDTOs} workspaces={workspaceDTOs} />;
}
