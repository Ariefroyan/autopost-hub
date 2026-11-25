import crypto from "node:crypto";
import path from "node:path";
import { existsSync } from "node:fs";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { ApiError } from "@/lib/apiError";

export const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");
const MAX_BYTES = 100 * 1024 * 1024;

const VIDEO_EXT = new Set([".mp4", ".mov"]);
const IMAGE_EXT = new Set([".jpg", ".jpeg", ".png"]);

export type SavedUpload = {
  fileName: string;
  mediaType: "VIDEO" | "IMAGE";
  size: number;
};

export async function saveUpload(file: File): Promise<SavedUpload> {
  if (!(file instanceof File) || file.size === 0) {
    throw new ApiError(400, "File media wajib diunggah (.mp4, .mov, .jpg, .png)");
  }
  if (file.size > MAX_BYTES) {
    throw new ApiError(413, "Ukuran file maksimal 100 MB");
  }

  const ext = path.extname(file.name).toLowerCase();
  const isVideo = file.type.startsWith("video/") || VIDEO_EXT.has(ext);
  const isImage = file.type.startsWith("image/") || IMAGE_EXT.has(ext);

  if (!isVideo && !isImage) {
    throw new ApiError(400, "Format file tidak didukung. Gunakan .mp4, .mov, .jpg, atau .png");
  }
  if (isVideo && !VIDEO_EXT.has(ext)) {
    throw new ApiError(400, "Ekstensi video harus .mp4 atau .mov");
  }
  if (isImage && !IMAGE_EXT.has(ext)) {
    throw new ApiError(400, "Ekstensi gambar harus .jpg, .jpeg, atau .png");
  }

  await mkdir(UPLOAD_DIR, { recursive: true });
  const fileName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(UPLOAD_DIR, fileName), buffer);

  return { fileName, mediaType: isVideo ? "VIDEO" : "IMAGE", size: file.size };
}

export async function deleteUpload(fileName: string) {
  const safeName = path.basename(fileName);
  if (!safeName || safeName === "." || safeName === "..") return;
  try {
    await unlink(path.join(UPLOAD_DIR, safeName));
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return;
    // Windows menolak hapus file yang sedang di-stream dashboard; biarkan sisa,
    // file tetap tidak dirujuk siapa pun setelah status selesai.
    if (code === "EBUSY" || code === "EPERM") {
      console.warn(`[uploads] file sedang dipakai, dilewati: ${safeName}`);
      return;
    }
    throw error;
  }
}

export function mediaFileExists(fileName: string) {
  return existsSync(path.join(UPLOAD_DIR, path.basename(fileName)));
}

export const MIME_BY_EXT: Record<string, string> = {
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};

export function mimeForFile(fileName: string) {
  return MIME_BY_EXT[path.extname(fileName).toLowerCase()] ?? "application/octet-stream";
}

export function publicMediaUrl(request: Request, fileName: string) {
  const base = process.env.PUBLIC_BASE_URL?.replace(/\/+$/, "") ?? new URL(request.url).origin;
  return `${base}/api/uploads/${encodeURIComponent(fileName)}`;
}

/**
 * URL absolut untuk provider yang menarik media sendiri (IG/FB/TikTok).
 * Provider tidak bisa menjangkau localhost, jadi konfigurasi lokal ditolak
 * lebih awal dengan pesan yang jelas alih-alih error opaque dari provider.
 */
export function absoluteMediaUrl(fileName: string) {
  const configured = process.env.PUBLIC_BASE_URL?.replace(/\/+$/, "");
  const base = configured || `http://localhost:${process.env.PORT ?? 3000}`;

  if (!configured || /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(base)) {
    throw new ApiError(
      400,
      "PUBLIC_BASE_URL belum diset ke URL publik. Instagram/Facebook/TikTok tidak bisa menarik media dari localhost.",
    );
  }

  return `${base}/api/uploads/${encodeURIComponent(fileName)}`;
}
