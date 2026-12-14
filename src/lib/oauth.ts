import { google } from "googleapis";
import { prisma } from "@/lib/prisma";
import { encryptToken } from "@/lib/crypto";
import { ApiError } from "@/lib/apiError";
import { PLATFORM_KEYS, type PlatformKey } from "@/lib/platforms";
import { publicOrigin } from "@/lib/publicUrl";

export const STATE_COOKIE = "autopost_oauth_state";
const REQUEST_TIMEOUT_MS = 20_000;

type Provider = {
  idEnv: string;
  secretEnv: string;
  configIdEnv?: string;
  scope: string;
  authorizeUrl: string;
};

const PROVIDERS: Record<PlatformKey, Provider> = {
  INSTAGRAM: {
    idEnv: "INSTAGRAM_APP_ID",
    secretEnv: "INSTAGRAM_APP_SECRET",
    configIdEnv: "INSTAGRAM_UNIFIED_CONFIG_ID",
    // Unified login mengambil izin dari config_id di dashboard Meta; daftar ini hanya
    // untuk dokumentasi dan pemeriksaan kesiapan, bukan parameter otorisasi.
    scope:
      "instagram_business_basic,instagram_business_content_publish,instagram_business_manage_comments,instagram_business_manage_messages",
    authorizeUrl: "https://www.facebook.com/v23.0/dialog/oauth",
  },
  FACEBOOK: {
    idEnv: "FACEBOOK_APP_ID",
    secretEnv: "FACEBOOK_APP_SECRET",
    // pages_messaging: balas DM Messenger. Balas komentar memakai pages_manage_posts.
    scope:
      "pages_show_list,pages_read_engagement,pages_manage_posts,publish_video,pages_messaging",
    authorizeUrl: "https://www.facebook.com/v23.0/dialog/oauth",
  },
  TIKTOK: {
    idEnv: "TIKTOK_CLIENT_KEY",
    secretEnv: "TIKTOK_CLIENT_SECRET",
    scope: "user.info.basic,video.publish,video.upload",
    authorizeUrl: "https://www.tiktok.com/v2/auth/authorize/",
  },
  YOUTUBE: {
    idEnv: "GOOGLE_CLIENT_ID",
    secretEnv: "GOOGLE_CLIENT_SECRET",
    // force-ssl wajib untuk membalas komentar YouTube (comments.insert).
    scope:
      "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/youtube.force-ssl",
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
  },
};

export type OAuthAccountResult = {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date | null;
  accountName: string | null;
  platformId: string | null;
};

/**
 * State OAuth tinggal di module terpisah (`oauthState.ts`) agar bisa diuji
 * tanpa memuat Prisma. Di sini hanya di-re-export untuk pemakaian internal.
 */
export { createState, verifyState, type OAuthState } from "@/lib/oauthState";

export function isPlatformKey(value: string): value is PlatformKey {
  return (PLATFORM_KEYS as readonly string[]).includes(value);
}

function credentials(platform: PlatformKey) {
  const provider = PROVIDERS[platform];
  const clientId = process.env[provider.idEnv];
  const clientSecret = process.env[provider.secretEnv];
  return { provider, clientId, clientSecret };
}

export function isProviderConfigured(platform: PlatformKey) {
  const { provider, clientId, clientSecret } = credentials(platform);
  const configId = provider.configIdEnv ? process.env[provider.configIdEnv]?.trim() : "n/a";
  return Boolean(clientId?.trim() && clientSecret?.trim() && configId);
}

export function redirectUri(request: Request, platform: PlatformKey) {
  return `${publicOrigin(request)}/api/auth/${platform.toLowerCase()}`;
}

/* ---------- authorize ---------- */

export function buildAuthorizeUrl(
  request: Request,
  platform: PlatformKey,
  state: string,
): string {
  const { provider, clientId } = credentials(platform);
  if (!clientId) throw new ApiError(500, `${provider.idEnv} belum diset`);

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri(request, platform),
    response_type: "code",
    scope: provider.scope,
    state,
  });

  if (platform === "INSTAGRAM") {
    const configId = provider.configIdEnv ? process.env[provider.configIdEnv]?.trim() : undefined;
    if (!configId) {
      throw new ApiError(500, "INSTAGRAM_UNIFIED_CONFIG_ID belum diset (Unified login Instagram)");
    }
    params.set("config_id", configId);
    // Unified login: izin ditentukan oleh konfigurasi, bukan parameter scope.
    params.delete("scope");
  }

  if (platform === "TIKTOK") {
    const key = params.get("client_id")!;
    params.delete("client_id");
    params.set("client_key", key);
  }
  if (platform === "YOUTUBE") {
    params.set("access_type", "offline");
    params.set("prompt", "consent");
    params.set("include_granted_scopes", "true");
  }

  return `${provider.authorizeUrl}?${params.toString()}`;
}

/* ---------- token exchange ---------- */

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const text = await response.text();
  let body: unknown;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { raw: text.slice(0, 300) };
  }

  if (!response.ok) {
    throw new ApiError(502, `Provider menolak permintaan: ${errorMessage(body)}`);
  }
  return body as T;
}

function errorMessage(body: unknown): string {
  if (!body || typeof body !== "object") return "respons tidak dikenal";
  const raw = body as Record<string, unknown>;
  const nested = raw.error as Record<string, unknown> | string | undefined;
  if (typeof nested === "string") return nested;
  if (nested && typeof nested === "object") {
    return [nested.message, nested.error_description, nested.code]
      .filter((value) => typeof value === "string" && value)
      .join(" · ") || JSON.stringify(nested).slice(0, 200);
  }
  const message = raw.error_description ?? raw.message ?? raw.raw;
  return typeof message === "string" ? message : "respons tidak dikenal";
}

function formBody(values: Record<string, string>) {
  return { headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(values) };
}

async function exchangeInstagram(code: string, uri: string): Promise<OAuthAccountResult> {
  const { provider, clientId, clientSecret } = credentials("INSTAGRAM");
  const configId = provider.configIdEnv ? process.env[provider.configIdEnv]?.trim() : undefined;
  if (!clientId?.trim() || !clientSecret?.trim() || !configId) {
    throw new ApiError(500, "Kredensial Unified login Instagram belum lengkap (INSTAGRAM_APP_ID/SECRET + INSTAGRAM_UNIFIED_CONFIG_ID)");
  }

  // Unified login: tukar kode → user access token via Facebook Graph API.
  const shortRaw = await requestJson<{
    access_token?: string;
    data?: { access_token?: string }[];
  }>("https://graph.facebook.com/v23.0/oauth/access_token", {
    method: "POST",
    ...formBody({
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: uri,
      grant_type: "authorization_code",
      code,
    }),
  });
  const shortToken = shortRaw.access_token ?? shortRaw.data?.[0]?.access_token;
  if (!shortToken) {
    throw new ApiError(502, "Instagram tidak mengembalikan access token. Cek App ID/Secret, config_id, dan redirect URI.");
  }

  // Perpanjang ke long-lived token (60 hari).
  const long = await requestJson<{ access_token: string; expires_in?: number }>(
    `https://graph.facebook.com/v23.0/oauth/access_token?${new URLSearchParams({
      grant_type: "fb_exchange_token",
      client_id: clientId,
      client_secret: clientSecret,
      fb_exchange_token: shortToken,
    })}`,
  );
  if (!long.access_token) {
    throw new ApiError(502, "Gagal memperpanjang token Instagram (fb_exchange_token).");
  }

  // Ambil Instagram Business Account yang terhubung dari token user.
  const me = await requestJson<{
    instagram_business_account?: { id?: string; username?: string };
  }>(
    `https://graph.facebook.com/v23.0/me?${new URLSearchParams({
      fields: "instagram_business_account{id,username}",
      access_token: long.access_token,
    })}`,
  );
  const ig = me.instagram_business_account;
  if (!ig?.id) {
    throw new ApiError(
      400,
      "Akun Instagram Business tidak ditemukan. Pastikan akun IG bertipe Professional/Business dan terhubung ke app ini di Meta.",
    );
  }

  return {
    accessToken: long.access_token,
    refreshToken: long.access_token, // dipakai ulang saat refresh (fb_exchange_token)
    expiresAt: long.expires_in ? new Date(Date.now() + long.expires_in * 1000) : null,
    accountName: ig.username ? `@${ig.username}` : null,
    platformId: ig.id,
  };
}

type FacebookPage = { id: string; name?: string; access_token?: string };

/** Pilih Page: permintaan eksplisit > FACEBOOK_PAGE_ID > Page pertama. */
function pickFacebookPage(
  pages: FacebookPage[],
  requestedPageId: string | null,
): FacebookPage | undefined {
  const preferred = requestedPageId ?? process.env.FACEBOOK_PAGE_ID?.trim() ?? null;
  if (!preferred) return pages[0];
  return pages.find((page) => page.id === preferred);
}

async function fetchFacebookPages(userToken: string): Promise<FacebookPage[]> {
  const body = await requestJson<{ data?: FacebookPage[] }>(
    `https://graph.facebook.com/v23.0/me/accounts?${new URLSearchParams({
      fields: "id,name,access_token",
      access_token: userToken,
    })}`,
  );
  return body.data ?? [];
}

/** Daftar Page yang bisa dikelola oleh token user yang tersimpan. */
export async function listFacebookPages(userToken: string) {
  const pages = await fetchFacebookPages(userToken);
  return pages.map((page) => ({ id: page.id, name: page.name ?? page.id }));
}

/**
 * Page harus berlangganan (subscribed_apps) ke app ini, kalau tidak Meta tidak
 * mengirim event feed/messages walau langganan level app sudah aktif.
 * Best-effort: gagal di sini tidak boleh membatalkan proses connect.
 */
export async function subscribeFacebookPageWebhook(
  pageId: string,
  pageToken: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await requestJson<{ success?: boolean }>(
      `https://graph.facebook.com/v23.0/${pageId}/subscribed_apps?${new URLSearchParams({
        subscribed_fields: "feed,messages",
        access_token: pageToken,
      })}`,
      { method: "POST" },
    );
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "gagal subscribe" };
  }
}

/** Token Page untuk pageId tertentu dari long-lived user token. */
export async function exchangeFacebookPage(userToken: string, pageId: string): Promise<OAuthAccountResult> {
  const pages = await fetchFacebookPages(userToken);
  const page = pickFacebookPage(pages, pageId);
  if (!page || page.id !== pageId || !page.access_token) {
    throw new ApiError(400, `Facebook Page ${pageId} tidak ada di akun Facebook yang terhubung.`);
  }
  return {
    accessToken: page.access_token,
    refreshToken: userToken,
    expiresAt: null,
    accountName: page.name ?? null,
    platformId: page.id,
  };
}

async function exchangeFacebook(
  code: string,
  uri: string,
  pageId: string | null,
): Promise<OAuthAccountResult> {
  const { provider, clientId, clientSecret } = credentials("FACEBOOK");
  if (!clientId || !clientSecret) throw new ApiError(500, `${provider.idEnv} belum diset`);

  const short = await requestJson<{ access_token: string }>(
    `https://graph.facebook.com/v23.0/oauth/access_token?${new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: uri,
      code,
    })}`,
  );

  const long = await requestJson<{ access_token: string; expires_in?: number }>(
    `https://graph.facebook.com/v23.0/oauth/access_token?${new URLSearchParams({
      grant_type: "fb_exchange_token",
      client_id: clientId,
      client_secret: clientSecret,
      fb_exchange_token: short.access_token,
    })}`,
  );

  const pages = await requestJson<{
    data?: { id: string; name?: string; access_token?: string }[];
  }>(
    `https://graph.facebook.com/v23.0/me/accounts?${new URLSearchParams({
      fields: "id,name,access_token",
      access_token: long.access_token,
    })}`,
  );

  const preferred = pageId ?? process.env.FACEBOOK_PAGE_ID?.trim() ?? null;
  const page = pickFacebookPage(pages.data ?? [], preferred);
  const available = (pages.data ?? []).map((entry) => entry.name ?? entry.id).join(", ");
  if (!page?.access_token) {
    throw new ApiError(
      400,
      preferred
        ? `Facebook Page ${preferred} tidak ditemukan di akun yang terhubung. Page tersedia: ${available || "tidak ada"}.`
        : "Tidak ada Facebook Page yang bisa dikelola. Pastikan akun punya Page dan izin pages_show_list disetujui.",
    );
  }

  return {
    accessToken: page.access_token,
    // long-lived user token disimpan agar page token bisa diambil ulang saat refresh
    refreshToken: long.access_token,
    expiresAt: long.expires_in ? new Date(Date.now() + long.expires_in * 1000) : null,
    accountName: page.name ?? null,
    platformId: page.id,
  };
}

async function exchangeTiktok(code: string, uri: string): Promise<OAuthAccountResult> {
  const { provider, clientId, clientSecret } = credentials("TIKTOK");
  if (!clientId || !clientSecret) throw new ApiError(500, `${provider.idEnv} belum diset`);

  const token = await requestJson<{
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
    open_id?: string;
  }>("https://open.tiktokapis.com/v2/oauth/token/", {
    method: "POST",
    ...formBody({
      client_key: clientId,
      client_secret: clientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: uri,
    }),
  });

  const info = await requestJson<{
    data?: { user?: { open_id?: string; display_name?: string; username?: string } };
  }>(
    "https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,username",
    { headers: { Authorization: `Bearer ${token.access_token}` } },
  );

  const user = info.data?.user;
  return {
    accessToken: token.access_token,
    refreshToken: token.refresh_token ?? null,
    expiresAt: token.expires_in ? new Date(Date.now() + token.expires_in * 1000) : null,
    accountName: user?.display_name ?? (user?.username ? `@${user.username}` : null),
    platformId: user?.open_id ?? token.open_id ?? null,
  };
}

async function exchangeYoutube(code: string, uri: string): Promise<OAuthAccountResult> {
  const { provider, clientId, clientSecret } = credentials("YOUTUBE");
  if (!clientId || !clientSecret) throw new ApiError(500, `${provider.idEnv} belum diset`);

  const oauth2 = new google.auth.OAuth2(clientId, clientSecret, uri);
  const { tokens } = await oauth2.getToken(code);
  if (!tokens.access_token) throw new ApiError(502, "Google tidak mengembalikan access token");

  oauth2.setCredentials(tokens);
  const youtube = google.youtube({ version: "v3", auth: oauth2 });
  const channels = await youtube.channels.list({ part: ["snippet"], mine: true });
  const channel = channels.data.items?.[0];

  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token ?? null,
    expiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
    accountName: channel?.snippet?.title ?? null,
    platformId: channel?.id ?? null,
  };
}

export async function exchangeCode(
  platform: PlatformKey,
  code: string,
  uri: string,
  pageId: string | null = null,
): Promise<OAuthAccountResult> {
  switch (platform) {
    case "INSTAGRAM":
      return exchangeInstagram(code, uri);
    case "FACEBOOK":
      return exchangeFacebook(code, uri, pageId);
    case "TIKTOK":
      return exchangeTiktok(code, uri);
    case "YOUTUBE":
      return exchangeYoutube(code, uri);
  }
}

/* ---------- persistence ---------- */

/** Token selalu masuk SQLite dalam bentuk terenkripsi AES-256-GCM. */
export async function saveAccount(
  workspaceId: string,
  platform: PlatformKey,
  result: OAuthAccountResult,
) {
  if (!result.platformId) {
    throw new ApiError(502, "Provider tidak mengembalikan id akun. Coba hubungkan ulang.");
  }
  const encryptedRefresh = result.refreshToken ? encryptToken(result.refreshToken) : null;

  // Saat reconnect, provider (mis. Google) bisa tidak mengirim refresh token baru.
  // Jangan timpa refresh token lama yang masih valid — hapus hanya jika punya
  // pengganti sungguhan.
  const data = {
    accountName: result.accountName,
    platformId: result.platformId,
    accessToken: encryptToken(result.accessToken),
    refreshToken: encryptedRefresh ?? undefined,
    expiresAt: result.expiresAt,
  };

  // Upsert per (workspace, platform, platformId): akun lain di platform yang sama
  // tidak tertimpa saat menambah Page/channel kedua.
  return prisma.socialAccount.upsert({
    where: {
      workspaceId_platform_platformId: {
        workspaceId,
        platform,
        platformId: result.platformId,
      },
    },
    update: data,
    create: { workspaceId, platform, ...data, refreshToken: encryptedRefresh },
  });
}
