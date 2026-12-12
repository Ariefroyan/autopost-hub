import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ApiError, apiErrorResponse } from "@/lib/apiError";
import { getValidAccessToken } from "@/lib/tokenManager";
import { requestJson } from "@/lib/platforms/http";
import { isPlatformKey } from "@/lib/oauth";
import type { PlatformKey } from "@/lib/platforms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Nama akun yang dilaporkan provider — sekaligus bukti token masih hidup. */
async function probe(platform: PlatformKey, accessToken: string, platformId: string | null) {
  switch (platform) {
    case "INSTAGRAM": {
      const me = await requestJson<{ username?: string }>(
        "Instagram me",
        `https://graph.instagram.com/v23.0/me?${new URLSearchParams({
          fields: "user_id,username",
          access_token: accessToken,
        })}`,
      );
      return me.username ? `@${me.username}` : null;
    }
    case "FACEBOOK": {
      if (!platformId) throw new ApiError(400, "Facebook Page id belum tersimpan. Reconnect OAuth.");
      const page = await requestJson<{ name?: string }>(
        "Facebook page",
        `https://graph.facebook.com/v23.0/${platformId}?${new URLSearchParams({
          fields: "name",
          access_token: accessToken,
        })}`,
      );
      return page.name ?? null;
    }
    case "TIKTOK": {
      const info = await requestJson<{
        data?: { user?: { display_name?: string; username?: string } };
      }>("TikTok user", "https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,username", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const user = info.data?.user;
      return user?.display_name ?? (user?.username ? `@${user.username}` : null);
    }
    case "YOUTUBE": {
      const channels = await requestJson<{ items?: { snippet?: { title?: string } }[] }>(
        "YouTube channel",
        "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true",
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      return channels.items?.[0]?.snippet?.title ?? null;
    }
  }
}

async function loadAccount(workspaceId: string, accountId: string) {
  const account = await prisma.socialAccount.findFirst({ where: { id: accountId, workspaceId } });
  if (!account) throw new ApiError(404, "Akun tidak ditemukan di workspace ini");
  return account;
}

/** Uji token satu akun ke provider. */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string; accountId: string }> },
) {
  try {
    const { id, accountId } = await params;
    const account = await loadAccount(id, accountId);

    const rawPlatform = account.platform.toUpperCase();
    if (!isPlatformKey(rawPlatform)) throw new ApiError(400, "Platform akun tidak dikenal");
    const platform = rawPlatform as PlatformKey;

    const accessToken = await getValidAccessToken(account);
    const accountName = await probe(platform, accessToken, account.platformId);

    return NextResponse.json({
      ok: true,
      accountId: account.id,
      platform,
      accountName,
      expiresAt: account.expiresAt,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

/** Hapus akun dari workspace. Post yang sudah ada menyimpan log historisnya. */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; accountId: string }> },
) {
  try {
    const { id, accountId } = await params;
    const deleted = await prisma.socialAccount.deleteMany({ where: { id: accountId, workspaceId: id } });
    if (deleted.count === 0) throw new ApiError(404, "Akun tidak ditemukan di workspace ini");
    return NextResponse.json({ success: true, accountId });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
