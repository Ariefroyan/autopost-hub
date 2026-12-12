import type { SocialAccount } from "@prisma/client";
import { google } from "googleapis";
import { prisma } from "@/lib/prisma";
import { decryptToken, encryptToken } from "@/lib/crypto";
import { ApiError } from "@/lib/apiError";
import { PLATFORMS, type PlatformKey } from "@/lib/platforms";

/** Refresh dilakukan 5 menit sebelum token benar-benar kedaluwarsa. */
export const REFRESH_WINDOW_MS = 5 * 60 * 1000;

export function needsRefresh(expiresAt: Date | null, now = Date.now()): boolean {
  return expiresAt !== null && expiresAt.getTime() - now <= REFRESH_WINDOW_MS;
}

type Refreshed = {
  accessToken: string;
  refreshToken?: string | null;
  expiresAt: Date | null;
};

async function refreshInstagram(accessToken: string): Promise<Refreshed> {
  const clientId = process.env.INSTAGRAM_APP_ID;
  const clientSecret = process.env.INSTAGRAM_APP_SECRET;
  if (!clientId || !clientSecret) {
    throw new ApiError(401, "Kredensial Instagram tidak lengkap. Reconnect OAuth diperlukan.");
  }

  const response = await fetch(
    `https://graph.facebook.com/v23.0/oauth/access_token?${new URLSearchParams({
      grant_type: "fb_exchange_token",
      client_id: clientId,
      client_secret: clientSecret,
      fb_exchange_token: accessToken,
    })}`,
    { signal: AbortSignal.timeout(20_000) },
  );
  const body = (await response.json().catch(() => null)) as
    | { access_token?: string; expires_in?: number }
    | null;

  if (!response.ok || !body?.access_token) {
    throw new ApiError(401, "Gagal refresh token Instagram. Reconnect OAuth diperlukan.");
  }

  return {
    accessToken: body.access_token,
    expiresAt: body.expires_in ? new Date(Date.now() + body.expires_in * 1000) : null,
  };
}

async function refreshFacebook(
  refreshToken: string | null,
  pageId: string | null,
): Promise<Refreshed> {
  if (!refreshToken) {
    throw new ApiError(401, "Refresh token Facebook tidak tersedia. Reconnect OAuth diperlukan.");
  }

  const pages = await fetch(
    `https://graph.facebook.com/v23.0/me/accounts?${new URLSearchParams({
      fields: "id,name,access_token",
      access_token: refreshToken,
    })}`,
    { signal: AbortSignal.timeout(20_000) },
  );
  const body = (await pages.json().catch(() => null)) as
    | { data?: { id: string; access_token?: string }[]; error?: { message?: string } }
    | null;

  const page = body?.data?.find((entry) => entry.id === pageId) ?? body?.data?.[0];
  const pageToken = page?.access_token;
  if (!pages.ok || !pageToken) {
    throw new ApiError(
      401,
      body?.error?.message ?? "Gagal refresh token Facebook Page. Reconnect OAuth diperlukan.",
    );
  }

  // Page token biasanya tidak kedaluwarsa; kalau iya, jalur refresh di atas akan menangani.
  return { accessToken: pageToken, expiresAt: null };
}

async function refreshTiktok(refreshToken: string | null): Promise<Refreshed> {
  const clientKey = process.env.TIKTOK_CLIENT_KEY;
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET;
  if (!clientKey || !clientSecret || !refreshToken) {
    throw new ApiError(401, "Kredensial TikTok tidak lengkap. Reconnect OAuth diperlukan.");
  }

  const response = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_key: clientKey,
      client_secret: clientSecret,
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  const body = (await response.json().catch(() => null)) as
    | { access_token?: string; refresh_token?: string; expires_in?: number }
    | null;

  if (!response.ok || !body?.access_token) {
    throw new ApiError(401, "Gagal refresh token TikTok. Reconnect OAuth diperlukan.");
  }

  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token ?? refreshToken,
    expiresAt: body.expires_in ? new Date(Date.now() + body.expires_in * 1000) : null,
  };
}

async function refreshYoutube(refreshToken: string | null): Promise<Refreshed> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret || !refreshToken) {
    throw new ApiError(401, "Refresh token YouTube tidak tersedia. Reconnect OAuth diperlukan.");
  }

  const oauth2 = new google.auth.OAuth2(clientId, clientSecret);
  oauth2.setCredentials({ refresh_token: refreshToken });
  const { credentials } = await oauth2.refreshAccessToken();

  if (!credentials.access_token) {
    throw new ApiError(401, "Gagal refresh token YouTube. Reconnect OAuth diperlukan.");
  }

  return {
    accessToken: credentials.access_token,
    refreshToken: credentials.refresh_token ?? refreshToken,
    expiresAt: credentials.expiry_date ? new Date(credentials.expiry_date) : null,
  };
}

async function refresh(platform: PlatformKey, account: SocialAccount): Promise<Refreshed> {
  const accessToken = decryptToken(account.accessToken);
  const refreshToken = account.refreshToken ? decryptToken(account.refreshToken) : null;

  switch (platform) {
    case "INSTAGRAM":
      return refreshInstagram(accessToken);
    case "FACEBOOK":
      return refreshFacebook(refreshToken, account.platformId);
    case "TIKTOK":
      return refreshTiktok(refreshToken);
    case "YOUTUBE":
      return refreshYoutube(refreshToken);
  }
}

/**
 * Mengembalikan access token siap pakai (sudah didekripsi) dan menyimpan
 * hasil refresh ke database jika token mendekati kedaluwarsa.
 */
export async function getValidAccessToken(account: SocialAccount): Promise<string> {
  const platform = account.platform.toUpperCase();
  if (!(platform in PLATFORMS)) {
    throw new ApiError(400, `Platform tidak dikenal: ${account.platform}`);
  }

  if (!needsRefresh(account.expiresAt)) {
    return decryptToken(account.accessToken);
  }

  const label = PLATFORMS[platform as PlatformKey].label;
  let refreshed: Refreshed;

  try {
    refreshed = await refresh(platform as PlatformKey, account);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(401, `Gagal refresh token ${label}. Reconnect OAuth diperlukan.`);
  }

  await prisma.socialAccount.update({
    where: { id: account.id },
    data: {
      accessToken: encryptToken(refreshed.accessToken),
      refreshToken:
        refreshed.refreshToken === undefined
          ? account.refreshToken
          : refreshed.refreshToken
            ? encryptToken(refreshed.refreshToken)
            : null,
      expiresAt: refreshed.expiresAt,
    },
  });

  return refreshed.accessToken;
}
