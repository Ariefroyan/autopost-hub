import type { ScheduledPost } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/apiError";
import { PLATFORM_KEYS, type PlatformKey } from "@/lib/platforms";
import type { PostDTO } from "@/lib/types";
import { deleteUpload, publicMediaUrl, saveUpload } from "@/lib/uploads";

export type PostOwner = { id: string; name: string };

function parsePlatformsField(raw: FormDataEntryValue | null): PlatformKey[] {
  if (typeof raw !== "string" || !raw.trim()) {
    throw new ApiError(400, "Field platforms wajib diisi (JSON array atau dipisah koma)");
  }

  let values: unknown[];
  try {
    const parsed = JSON.parse(raw);
    values = Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    values = raw.split(",");
  }

  const normalized = values.map((value) => String(value).trim().toUpperCase()).filter(Boolean);
  if (normalized.length === 0) {
    throw new ApiError(400, "Pilih minimal satu platform target");
  }

  const unknown = normalized.filter(
    (value): boolean => !(PLATFORM_KEYS as readonly string[]).includes(value),
  );
  if (unknown.length > 0) {
    throw new ApiError(400, `Platform tidak dikenal: ${unknown.join(", ")}`);
  }

  return [...new Set(normalized)] as PlatformKey[];
}

function parseScheduledAt(raw: FormDataEntryValue | null): Date {
  if (typeof raw !== "string" || !raw.trim()) return new Date();

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new ApiError(400, "Format scheduledAt harus ISO 8601 yang valid");
  }
  return parsed;
}

export async function createPostFromForm({
  request,
  workspace,
  form,
  createdBy,
}: {
  request: Request;
  workspace: PostOwner;
  form: FormData;
  createdBy: "MANUAL" | "AI_AGENT";
}): Promise<{ post: ScheduledPost; publicMediaUrl: string; platforms: PlatformKey[] }> {
  const titleRaw = form.get("title");
  const captionRaw = form.get("caption");
  const title = typeof titleRaw === "string" ? titleRaw.trim() : "";
  const caption = typeof captionRaw === "string" ? captionRaw.trim() : "";

  if (!title) throw new ApiError(400, "Judul wajib diisi");
  if (title.length > 100) throw new ApiError(400, "Judul maksimal 100 karakter");
  if (!caption) throw new ApiError(400, "Caption wajib diisi");
  if (caption.length > 2200) throw new ApiError(400, "Caption maksimal 2200 karakter");

  const platforms = parsePlatformsField(form.get("platforms"));
  const scheduledAt = parseScheduledAt(form.get("scheduledAt"));

  const file = form.get("file");
  if (!(file instanceof File)) {
    throw new ApiError(400, "Field file wajib berupa video atau gambar");
  }

  const upload = await saveUpload(file);

  if (upload.mediaType === "IMAGE" && platforms.includes("YOUTUBE")) {
    await deleteUpload(upload.fileName);
    throw new ApiError(400, "YouTube Shorts hanya menerima video, bukan gambar");
  }

  try {
    const post = await prisma.scheduledPost.create({
      data: {
        workspaceId: workspace.id,
        title,
        caption,
        mediaType: upload.mediaType,
        mediaFileName: upload.fileName,
        platforms: platforms.join(","),
        scheduledAt,
        status: "PENDING",
        createdBy,
      },
    });

    return {
      post,
      publicMediaUrl: publicMediaUrl(request, upload.fileName),
      platforms,
    };
  } catch (error) {
    await deleteUpload(upload.fileName);
    throw error;
  }
}

export function serializePost(post: ScheduledPost, workspace: PostOwner): PostDTO {
  return {
    id: post.id,
    title: post.title,
    caption: post.caption,
    mediaType: post.mediaType,
    mediaFileName: post.mediaFileName,
    platforms: post.platforms,
    scheduledAt: post.scheduledAt.toISOString(),
    status: post.status,
    platformLogs: post.platformLogs,
    createdBy: post.createdBy,
    createdAt: post.createdAt.toISOString(),
    workspace,
  };
}
