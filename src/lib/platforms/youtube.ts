import { createReadStream } from "node:fs";
import { google } from "googleapis";
import { ApiError } from "@/lib/apiError";
import { SHORTS_TAG, ensureShortsTag } from "@/lib/shorts";
import type { UploadContext, UploadResult } from "./types";

const TITLE_LIMIT = 100;

/** YouTube Shorts: upload stream langsung dari disk, tag #Shorts otomatis. */
export async function uploadYoutube(context: UploadContext): Promise<UploadResult> {
  if (context.mediaType !== "VIDEO") {
    throw new ApiError(400, "YouTube Shorts hanya menerima video, bukan foto");
  }

  const oauth2 = new google.auth.OAuth2();
  oauth2.setCredentials({ access_token: context.accessToken });

  const youtube = google.youtube({ version: "v3", auth: oauth2 });
  const title = ensureShortsTag(context.title, TITLE_LIMIT);
  const description = ensureShortsTag(context.caption, 5_000);

  const inserted = await youtube.videos.insert({
    part: ["snippet", "status"],
    requestBody: {
      snippet: {
        title,
        description,
        categoryId: "22",
      },
      status: {
        privacyStatus: process.env.YOUTUBE_PRIVACY_STATUS?.trim() || "public",
        selfDeclaredMadeForKids: false,
      },
    },
    media: { body: createReadStream(context.filePath) },
  });

  const videoId = inserted.data.id;
  if (!videoId) throw new ApiError(502, "YouTube: video id tidak dikembalikan");

  return {
    status: "SUCCESS",
    message: `Shorts terunggah (${title.includes(SHORTS_TAG) ? "#Shorts disisipkan" : "tag sudah ada"})`,
    externalId: videoId,
  };
}
