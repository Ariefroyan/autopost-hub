import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, apiErrorResponse } from "@/lib/apiError";
import {
  exchangeFacebookPage,
  listFacebookPages,
  saveAccount,
  subscribeFacebookPageWebhook,
} from "@/lib/oauth";
import { decryptToken } from "@/lib/crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Long-lived user token disimpan sebagai refreshToken akun Facebook, jadi daftar
 * Page bisa diambil tanpa OAuth ulang. Semua Page memakai token user yang sama.
 */
async function userTokenFor(workspaceId: string) {
  const account = await prisma.socialAccount.findFirst({
    where: { workspaceId, platform: "FACEBOOK", refreshToken: { not: null } },
    orderBy: { updatedAt: "desc" },
  });
  if (!account?.refreshToken) {
    throw new ApiError(400, "Hubungkan akun Facebook dulu sebelum menambah Page.");
  }
  return { account, userToken: decryptToken(account.refreshToken) };
}

/** Daftar Page yang dikelola akun Facebook workspace ini. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { userToken } = await userTokenFor(id);
    const pages = await listFacebookPages(userToken);

    const connected = await prisma.socialAccount.findMany({
      where: { workspaceId: id, platform: "FACEBOOK" },
      select: { platformId: true },
    });
    const connectedIds = new Set(connected.map((row) => row.platformId));

    return NextResponse.json({
      pages: pages.map((page) => ({ ...page, connected: connectedIds.has(page.id) })),
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

/** Tambahkan satu Page tertentu ke workspace (akun Facebook kedua, ketiga, ...). */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = (await request.json().catch(() => null)) as { pageId?: unknown } | null;
    const pageId = typeof body?.pageId === "string" ? body.pageId.trim() : "";
    if (!pageId) throw new ApiError(400, "Field pageId wajib diisi");

    const { userToken } = await userTokenFor(id);
    const result = await exchangeFacebookPage(userToken, pageId);
    const account = await saveAccount(id, "FACEBOOK", result);

    const subscribed = await subscribeFacebookPageWebhook(result.platformId!, result.accessToken);
    if (!subscribed.ok) {
      console.warn(`[facebook:pages] subscribe ${result.platformId} gagal: ${subscribed.error}`);
    }

    return NextResponse.json({
      success: true,
      account: {
        id: account.id,
        platform: account.platform,
        accountName: account.accountName,
        platformId: account.platformId,
        expiresAt: account.expiresAt,
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
