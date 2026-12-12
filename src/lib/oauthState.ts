import crypto from "node:crypto";

/**
 * State OAuth (penjaga CSRF) dipisah dari `oauth.ts` supaya bisa diuji
 * tanpa memuat Prisma. Payload ditandatangani HMAC-SHA256 dengan kunci
 * turunan ENCRYPTION_KEY, dan berlaku 10 menit.
 */
const STATE_TTL_MS = 10 * 60 * 1000;
const PLATFORM_VALUES = ["INSTAGRAM", "FACEBOOK", "TIKTOK", "YOUTUBE"] as const;
type PlatformName = (typeof PLATFORM_VALUES)[number];

export type OAuthState = {
  workspaceId: string;
  platform: PlatformName;
  /** Opsional: Page Facebook yang dipilih saat memulai OAuth. */
  pageId?: string;
  nonce: string;
  exp: number;
};

export function isPlatformName(value: string): value is PlatformName {
  return (PLATFORM_VALUES as readonly string[]).includes(value);
}

function stateKey() {
  const secret = process.env.ENCRYPTION_KEY;
  if (!secret) throw new Error("ENCRYPTION_KEY belum diset");
  return crypto.createHash("sha256").update(`oauth-state:${secret}`).digest();
}

function sign(body: string) {
  return crypto.createHmac("sha256", stateKey()).update(body).digest("base64url");
}

export function createState(
  workspaceId: string,
  platform: PlatformName,
  pageId?: string | null,
): string {
  const payload: OAuthState = {
    workspaceId,
    platform,
    ...(pageId ? { pageId } : {}),
    nonce: crypto.randomBytes(9).toString("base64url"),
    exp: Date.now() + STATE_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function verifyState(state: string): OAuthState | null {
  const [body, signature] = state.split(".");
  if (!body || !signature) return null;

  const expected = sign(body);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as OAuthState;
    if (!payload.workspaceId || !isPlatformName(payload.platform) || payload.exp < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
