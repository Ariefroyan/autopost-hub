import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { ApiError } from "@/lib/apiError";
import { requestJson } from "./http";
import type { UploadContext, UploadResult } from "./types";

const GRAPH = "https://graph.facebook.com/v23.0";

/**
 * Facebook Page:
 * - Video -> sesi video_reels 3 fase (start, upload binary, finish/publish).
 * - Foto  -> /{page-id}/photos dengan url publik.
 */
export async function uploadFacebook(context: UploadContext): Promise<UploadResult> {
  const pageId = context.account.platformId;
  if (!pageId) {
    throw new ApiError(400, "Facebook Page id belum tersimpan. Reconnect OAuth.");
  }

  if (context.mediaType !== "VIDEO") {
    const photo = await requestJson<{ id?: string; post_id?: string }>(
      "Facebook foto",
      `${GRAPH}/${pageId}/photos`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          url: context.mediaUrl,
          caption: context.caption,
          access_token: context.accessToken,
        }),
      },
    );

    return {
      status: "SUCCESS",
      message: "Foto terpublikasi ke Page",
      externalId: photo.post_id ?? photo.id,
    };
  }

  const start = await requestJson<{ video_id?: string; upload_url?: string }>(
    "Facebook Reels start",
    `${GRAPH}/${pageId}/video_reels`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        upload_phase: "start",
        access_token: context.accessToken,
      }),
    },
  );

  if (!start.video_id || !start.upload_url) {
    throw new ApiError(502, "Facebook: sesi upload Reels tidak lengkap");
  }

  const upload = await fetch(start.upload_url, {
    method: "POST",
    headers: {
      Authorization: `OAuth ${context.accessToken}`,
      offset: "0",
      file_size: String(context.fileSize),
      "Content-Type": "application/octet-stream",
    },
    body: Readable.toWeb(createReadStream(context.filePath)) as ReadableStream,
    duplex: "half",
  } as RequestInit & { duplex: "half" });

  if (!upload.ok) {
    const detail = await upload.text().catch(() => "");
    throw new ApiError(502, `Facebook: upload binary gagal (${upload.status}) ${detail.slice(0, 200)}`);
  }

  await requestJson<{ success?: boolean }>("Facebook Reels finish", `${GRAPH}/${pageId}/video_reels`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      upload_phase: "finish",
      video_id: start.video_id,
      video_state: "PUBLISHED",
      description: context.caption,
      access_token: context.accessToken,
    }),
  });

  return {
    status: "SUCCESS",
    message: "Reels terpublikasi ke Page",
    externalId: start.video_id,
  };
}
