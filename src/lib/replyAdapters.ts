import { google } from "googleapis";
import { ApiError } from "@/lib/apiError";
import { getValidAccessToken } from "@/lib/tokenManager";
import type { InboxItem, SocialAccount } from "@prisma/client";

/**
 * Mengirim balasan ke platform asal. Satu fungsi per bentuk API:
 * - Meta Graph (Facebook & Instagram): komentar dibalas ke ID komentar,
 *   DM dikirim ke PSID/IGSID pengirim.
 * - YouTube: balasan komentar lewat commentThreads/comments.insert.
 * - TikTok: API publik belum menyediakan balasan komentar/DM, jadi item
 *   diarahkan ke staf (tidak ada jalur otomatis).
 */

const GRAPH = "https://graph.facebook.com/v23.0";

async function graphPost(path: string, body: Record<string, unknown>) {
  const response = await fetch(`${GRAPH}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25_000),
  });
  const raw = await response.text();
  if (!response.ok) {
    throw new ApiError(502, `Meta Graph ${response.status}: ${raw.slice(0, 300)}`);
  }
  try {
    return JSON.parse(raw) as { id?: string };
  } catch {
    return {};
  }
}

export async function sendReply(item: InboxItem, account: SocialAccount, text: string) {
  const platform = item.platform.toUpperCase();
  const accessToken = await getValidAccessToken(account);

  if (platform === "FACEBOOK" || platform === "INSTAGRAM") {
    if (!item.externalId) throw new ApiError(400, "ID komentar/pesan tidak tersimpan di inbox");

    if (item.kind === "COMMENT") {
      const result = await graphPost(`${encodeURIComponent(item.externalId)}/comments`, {
        message: text,
        access_token: accessToken,
      });
      return result.id ?? null;
    }

    const ownerId = account.platformId;
    if (!ownerId) throw new ApiError(400, "Akun belum punya platformId (Page/IG ID)");
    if (!item.authorRef) throw new ApiError(400, "ID pengirim DM tidak tersimpan di inbox");

    const result = await graphPost(`${encodeURIComponent(ownerId)}/messages`, {
      recipient: { id: item.authorRef },
      messaging_type: "RESPONSE",
      message: { text },
      access_token: accessToken,
    });
    return result.id ?? null;
  }

  if (platform === "YOUTUBE") {
    if (item.kind !== "COMMENT") {
      throw new ApiError(400, "YouTube tidak mendukung balasan DM lewat API ini");
    }
    const oauth2 = new google.auth.OAuth2();
    oauth2.setCredentials({ access_token: accessToken });
    const youtube = google.youtube({ version: "v3", auth: oauth2 });
    const inserted = await youtube.comments.insert({
      part: ["snippet"],
      requestBody: {
        snippet: {
          parentId: item.externalId,
          textOriginal: text,
        },
      },
    });
    return inserted.data.id ?? null;
  }

  throw new ApiError(
    400,
    `Balasan otomatis ${platform} belum didukung API resmi. Eskalasi ke staf untuk menjawab manual.`,
  );
}
