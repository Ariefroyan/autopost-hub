import type { PlatformKey } from "./index";
import type { Uploader } from "./types";
import { uploadInstagram } from "./instagram";
import { uploadFacebook } from "./facebook";
import { uploadTiktok } from "./tiktok";
import { uploadYoutube } from "./youtube";

/**
 * Server-only: modul uploader mengimpor fs/googleapis, jadi tidak boleh
 * diekspor lewat `@/lib/platforms` yang dipakai client component.
 */
export const UPLOADERS: Record<PlatformKey, Uploader> = {
  INSTAGRAM: uploadInstagram,
  FACEBOOK: uploadFacebook,
  TIKTOK: uploadTiktok,
  YOUTUBE: uploadYoutube,
};
