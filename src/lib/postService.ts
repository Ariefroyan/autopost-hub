import type { ScheduledPost, SocialAccount } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/apiError";
import { PLATFORM_KEYS, type PlatformKey } from "@/lib/platforms";
import type { PostDTO } from "@/lib/types";
import { deleteUpload, publicMediaUrl, saveUpload } from "@/lib/uploads";

export type PostOwner = { id: string; name: string };

type ParsedTarget = {
  accountId: string;
  platform: PlatformKey;
  account: SocialAccount;
};

function parseAccountIds(raw: FormDataEntryValue | null): string[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((v) => String(v).trim()).filter(Boolean);
  } catch {
    return raw.split(",").map((v) => v.trim()).filter(Boolean);
  }
}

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

  const unknown = normalized.filter((value) => !(PLATFORM_KEYS as readonly string[]).includes(value));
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

/** targetAccountIds menentukan target eksplisit. Kalau kosong, target diambil
 *  dari akun yang terdaftar untuk platform yang dipilih. */
async function resolveTargets(
  workspaceId: string,
  accountIdsRaw: FormDataEntryValue | null,
  platforms: PlatformKey[],
): Promise<{ targets: ParsedTarget[]; platforms: PlatformKey[] }> {
  const ids = parseAccountIds(accountIdsRaw);
  if (ids.length > 0) {
    if (ids.length !== new Set(ids).size) {
      throw new ApiError(400, "targetAccountIds tidak boleh ada duplikat");
    }
    const rows = await prisma.socialAccount.findMany({
      where: { workspaceId, id: { in: ids } },
    });
    const byId = new Map(rows.map((row) => [row.id, row]));
    const missing = ids.filter((id) => !byId.has(id));
    if (missing.length > 0) {
      throw new ApiError(400, `Akun target tidak ditemukan di workspace ini: ${missing.join(", ")}`);
    }
    const targets: ParsedTarget[] = ids.map((id) => {
      const account = byId.get(id)!;
      return { accountId: account.id, platform: account.platform.toUpperCase() as PlatformKey, account };
    });
    return { targets, platforms: [...new Set(targets.map((t) => t.platform))] };
  }

  if (platforms.length === 0) {
    throw new ApiError(400, "Pilih minimal satu platform target");
  }
  const rows = await prisma.socialAccount.findMany({
    where: { workspaceId, platform: { in: platforms } },
  });
  const targets: ParsedTarget[] = rows.map((account) => ({
    accountId: account.id,
    platform: account.platform.toUpperCase() as PlatformKey,
    account,
  }));
  return {
    targets,
    // Workspace belum punya akun untuk platform ini: platform yang diminta tetap
    // disimpan agar worker melaporkan "akun belum terhubung" per platform.
    platforms:
      rows.length > 0
        ? [...new Set(rows.map((row) => row.platform.toUpperCase() as PlatformKey))]
        : platforms,
  };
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
}): Promise<{
  post: ScheduledPost;
  publicMediaUrl: string;
  platforms: PlatformKey[];
  targetAccountIds: string[];
}> {
  const titleRaw = form.get("title");
  const captionRaw = form.get("caption");
  const title = typeof titleRaw === "string" ? titleRaw.trim() : "";
  const caption = typeof captionRaw === "string" ? captionRaw.trim() : "";

  if (!title) throw new ApiError(400, "Judul wajib diisi");
  if (title.length > 100) throw new ApiError(400, "Judul maksimal 100 karakter");
  if (!caption) throw new ApiError(400, "Caption wajib diisi");
  if (caption.length > 2200) throw new ApiError(400, "Caption maksimal 2200 karakter");

  const accountIdsField = form.get("targetAccountIds") ?? form.get("accountIds");
  const ids = parseAccountIds(accountIdsField);
  // targetAccountIds ada → platform tidak wajib (target eksplisit mengerus platform).
  // targetAccountIds tidak ada → platform wajib.
  let platforms: PlatformKey[] = [];
  if (ids.length === 0) {
    platforms = parsePlatformsField(form.get("platforms"));
  }
  const { targets, platforms: resolvedPlatforms } = await resolveTargets(workspace.id, accountIdsField, platforms);
  const finalPlatforms = resolvedPlatforms;
  const targetAccountIds = targets.map((t) => t.accountId);

  const scheduledAt = parseScheduledAt(form.get("scheduledAt"));

  const file = form.get("file");
  if (!(file instanceof File)) {
    throw new ApiError(400, "Field file wajib berupa video atau gambar");
  }

  const upload = await saveUpload(file);

  if (upload.mediaType === "IMAGE" && finalPlatforms.includes("YOUTUBE")) {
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
        platforms: finalPlatforms.join(","),
        targetAccountIds: JSON.stringify(targetAccountIds),
        scheduledAt,
        status: "PENDING",
        createdBy,
      },
    });

    return {
      post,
      publicMediaUrl: publicMediaUrl(request, upload.fileName),
      platforms: finalPlatforms,
      targetAccountIds,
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
    targetAccountIds: post.targetAccountIds,
    scheduledAt: post.scheduledAt.toISOString(),
    status: post.status,
    platformLogs: post.platformLogs,
    createdBy: post.createdBy,
    createdAt: post.createdAt.toISOString(),
    workspace,
  };
}
