import { google } from "googleapis";
import { prisma } from "@/lib/prisma";
import { encryptToken } from "@/lib/crypto";
import { ApiError } from "@/lib/apiError";
import { PLATFORM_KEYS, type PlatformKey } from "@/lib/platforms";

export const STATE_COOKIE = "autopost_oauth_state";
const REQUEST_TIMEOUT_MS = 20_000;

type Provider = {
  idEnv: string;
  secretEnv: string;
  scope: string;
  authorizeUrl: string;
};

const PROVIDERS: Record<PlatformKey, Provider> = {
  INSTAGRAM: {
    idEnv: "INSTAGRAM_APP_ID",
    secretEnv: "INSTAGRAM_APP_SECRET",
    scope: "instagram_business_basic,instagram_business_content_publish",
    authorizeUrl: "https://www.instagram.com/oauth/authorize",
  },
  FACEBOOK: {
    idEnv: "FACEBOOK_APP_ID",
    secretEnv: "FACEBOOK_APP_SECRET",
    scope: "pages_show_list,pages_read_engagement,pages_manage_posts,pages_manage_videos",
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
    scope:
      "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly",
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
  const { clientId, clientSecret } = credentials(platform);
  return Boolean(clientId && clientSecret);
}

export function redirectUri(request: Request, platform: PlatformKey) {
  const base = process.env.PUBLIC_BASE_URL?.replace(/\/+$/, "") ?? new URL(request.url).origin;
  return `${base}/api/auth/${platform.toLowerCase()}`;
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
  if (!clientId || !clientSecret) throw new ApiError(500, `${provider.idEnv} belum diset`);

  // Meta kadang membalas token di top-level, kadang dibungkus `data[]`.
  const shortRaw = await requestJson<{
    access_token?: string;
    data?: { access_token?: string }[];
  }>("https://api.instagram.com/oauth/access_token", {
    method: "POST",
    ...formBody({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "authorization_code",
      redirect_uri: uri,
      code,
    }),
  });
  const shortToken = shortRaw.access_token ?? shortRaw.data?.[0]?.access_token;
  if (!shortToken) {
    throw new ApiError(502, "Instagram tidak mengembalikan access token. Cek App ID/Secret dan redirect URI.");
  }

  const long = await requestJson<{ access_token: string; expires_in?: number }>(
    `https://graph.instagram.com/access_token?${new URLSearchParams({
      grant_type: "ig_exchange_token",
      client_secret: clientSecret,
      access_token: shortToken,
    })}`,
  );

  const me = await requestJson<{ user_id?: string; id?: string; username?: string }>(
    `https://graph.instagram.com/v23.0/me?${new URLSearchParams({
      fields: "user_id,username,account_type",
      access_token: long.access_token,
    })}`,
  );

  return {
    accessToken: long.access_token,
    refreshToken: null,
    expiresAt: long.expires_in ? new Date(Date.now() + long.expires_in * 1000) : null,
    accountName: me.username ? `@${me.username}` : null,
    platformId: me.user_id ?? me.id ?? null,
  };
}

async function exchangeFacebook(code: string, uri: string): Promise<OAuthAccountResult> {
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

  const configuredPageId = process.env.FACEBOOK_PAGE_ID?.trim();
  const page = (pages.data ?? []).find(
    (entry) => configuredPageId && entry.id === configuredPageId,
  ) ?? pages.data?.[0];
  if (!page?.access_token) {
    throw new ApiError(
      400,
      "Tidak ada Facebook Page yang bisa dikelola. Pastikan akun punya Page dan izin pages_show_list disetujui.",
    );
  }
  if (configuredPageId && page.id !== configuredPageId) {
    throw new ApiError(
      400,
      `Facebook Page ${configuredPageId} tidak ditemukan di akun yang terhubung. Periksa FACEBOOK_PAGE_ID di .env.`,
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
): Promise<OAuthAccountResult> {
  switch (platform) {
    case "INSTAGRAM":
      return exchangeInstagram(code, uri);
    case "FACEBOOK":
      return exchangeFacebook(code, uri);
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

  return prisma.socialAccount.upsert({
    where: { workspaceId_platform: { workspaceId, platform } },
    update: data,
    create: { workspaceId, platform, ...data, refreshToken: encryptedRefresh },
  });
}
