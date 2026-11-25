import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateBearer } from "@/lib/integrationAuth";
import { apiErrorResponse } from "@/lib/apiError";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function connectionStatus(expiresAt: Date | null) {
  if (!expiresAt) return "ACTIVE";
  const diff = expiresAt.getTime() - Date.now();
  if (diff <= 0) return "EXPIRED";
  if (diff < 7 * 24 * 60 * 60 * 1000) return "EXPIRING_SOON";
  return "ACTIVE";
}

export async function GET(request: Request) {
  try {
    const auth = await authenticateBearer(request);
    if ("response" in auth) return auth.response;
    const { workspace } = auth;

    const accounts = await prisma.socialAccount.findMany({
      where: { workspaceId: workspace.id },
      orderBy: { platform: "asc" },
    });

    return NextResponse.json({
      connected: true,
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      connectedPlatforms: accounts.map((account) => ({
        platform: account.platform,
        accountName: account.accountName,
        status: connectionStatus(account.expiresAt),
      })),
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
