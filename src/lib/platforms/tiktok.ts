import { ApiError } from "@/lib/apiError";
import { requestJson, sleep } from "./http";
import type { UploadContext, UploadResult } from "./types";

const BASE = "https://open.tiktokapis.com/v2";
const POLL_INTERVAL_MS = 5_000;
const POLL_TIMEOUT_MS = 60_000;

type TikTokResponse<T> = {
  data?: T;
  error?: { code?: string; message?: string; log_id?: string };
};

function privacyLevel() {
  // Aplikasi TikTok yang belum lolos audit hanya boleh SELF_ONLY (private).
  return process.env.TIKTOK_PRIVACY_LEVEL?.trim() || "SELF_ONLY";
}

async function call<T>(
  label: string,
  path: string,
  accessToken: string,
  payload: unknown,
): Promise<T> {
  const body = await requestJson<TikTokResponse<T>>(label, `${BASE}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json; charset=UTF-8",
    },
    body: JSON.stringify(payload),
  });

  const code = body.error?.code;
  if (code && code !== "ok") {
    throw new ApiError(502, `TikTok: ${body.error?.message ?? code}`);
  }
  return (body.data ?? {}) as T;
}

/** TikTok Content Posting API v2 — video PULL_FROM_URL atau photo post. */
export async function uploadTiktok(context: UploadContext): Promise<UploadResult> {
  const isVideo = context.mediaType === "VIDEO";
  const title = context.caption.slice(0, 2200);

  const init = isVideo
    ? await call<{ publish_id?: string }>(
        "TikTok video init",
        "/post/publish/video/init/",
        context.accessToken,
        {
          post_info: { title, privacy_level: privacyLevel() },
          source_info: { source: "PULL_FROM_URL", video_url: context.mediaUrl },
        },
      )
    : await call<{ publish_id?: string }>(
        "TikTok foto init",
        "/post/publish/content/init/",
        context.accessToken,
        {
          post_info: { title, privacy_level: privacyLevel() },
          source_info: {
            source: "PULL_FROM_URL",
            photo_images: [context.mediaUrl],
            photo_cover_index: 0,
          },
          post_mode: "DIRECT_POST",
          media_type: "PHOTO",
        },
      );

  const publishId = init.publish_id;
  if (!publishId) throw new ApiError(502, "TikTok: publish_id tidak dikembalikan");

  const deadline = Date.now() + POLL_TIMEOUT_MS;
  let lastStatus = "PROCESSING_UPLOAD";

  while (Date.now() < deadline) {
    await sleep(POLL_INTERVAL_MS);
    const status = await call<{
      status?: string;
      fail_reason?: string;
      publicaly_available_post_id?: string[];
    }>("TikTok status", "/post/publish/status/fetch/", context.accessToken, {
      publish_id: publishId,
    });

    lastStatus = status.status ?? lastStatus;
    if (lastStatus === "PUBLISH_COMPLETE") {
      return {
        status: "SUCCESS",
        message: "Video terpublikasi ke TikTok",
        externalId: publishId,
      };
    }
    if (lastStatus === "FAILED") {
      throw new ApiError(502, `TikTok: publish gagal (${status.fail_reason ?? "tanpa alasan"})`);
    }
  }

  // Masih diproses di sisi TikTok: jangan retry, karena publish_id sudah diterima.
  return {
    status: "SUCCESS",
    message: `TikTok menerima publish_id (status akhir ${lastStatus})`,
    externalId: publishId,
  };
}
