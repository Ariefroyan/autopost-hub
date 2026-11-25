import { ApiError } from "@/lib/apiError";
import { requestJson, sleep } from "./http";
import type { UploadContext, UploadResult } from "./types";

const GRAPH = "https://graph.instagram.com/v23.0";
const POLL_INTERVAL_MS = 6_000;
const POLL_TIMEOUT_MS = 5 * 60_000;

/**
 * Instagram Reels / feed foto:
 * buat container -> tunggu status FINISHED -> media_publish.
 * Konten diambil provider lewat video_url/image_url (PULL), bukan upload binary.
 */
export async function uploadInstagram(context: UploadContext): Promise<UploadResult> {
  const igUserId = context.account.platformId;
  if (!igUserId) {
    throw new ApiError(400, "Instagram user id belum tersimpan. Reconnect OAuth.");
  }

  const isVideo = context.mediaType === "VIDEO";
  const container = await requestJson<{ id?: string }>("Instagram container", `${GRAPH}/${igUserId}/media`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      caption: context.caption,
      access_token: context.accessToken,
      ...(isVideo
        ? { media_type: "REELS", video_url: context.mediaUrl }
        : { image_url: context.mediaUrl }),
    }),
  });

  if (!container.id) throw new ApiError(502, "Instagram: container id tidak dikembalikan");

  const deadline = Date.now() + POLL_TIMEOUT_MS;
  let lastStatus = "IN_PROGRESS";

  while (Date.now() < deadline) {
    await sleep(POLL_INTERVAL_MS);
    const status = await requestJson<{ status_code?: string; status?: string }>(
      "Instagram status",
      `${GRAPH}/${container.id}?${new URLSearchParams({
        fields: "status_code,status",
        access_token: context.accessToken,
      })}`,
    );

    lastStatus = status.status_code ?? "IN_PROGRESS";
    if (lastStatus === "FINISHED") break;
    if (lastStatus === "ERROR" || lastStatus === "EXPIRED") {
      throw new ApiError(502, `Instagram: container ${lastStatus} (${status.status ?? "tanpa detail"})`);
    }
  }

  if (lastStatus !== "FINISHED") {
    throw new ApiError(504, `Instagram: container belum siap setelah 5 menit (status ${lastStatus})`);
  }

  const published = await requestJson<{ id?: string }>(
    "Instagram publish",
    `${GRAPH}/${igUserId}/media_publish`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        creation_id: container.id,
        access_token: context.accessToken,
      }),
    },
  );

  return {
    status: "SUCCESS",
    message: isVideo ? "Reels terpublikasi" : "Foto terpublikasi",
    externalId: published.id,
  };
}
