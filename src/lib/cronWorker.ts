import { stat } from "node:fs/promises";
import path from "node:path";
import cron from "node-cron";
import type { ScheduledPost, SocialAccount } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getValidAccessToken } from "@/lib/tokenManager";
import {
  parseLogs,
  parsePlatforms,
  type PlatformKey,
  type PlatformLog,
} from "@/lib/platforms";
import { UPLOADERS } from "@/lib/platforms/registry";
import { UPLOAD_DIR, absoluteMediaUrl, deleteUpload, mimeForFile } from "@/lib/uploads";
import { computeStatus, shouldDeleteMedia } from "@/lib/workerRules";

type Outcome = {
  platform: PlatformKey;
  status: "SUCCESS" | "FAILED";
  message: string;
  externalId?: string;
  at: string;
};

const globalForCron = globalThis as typeof globalThis & {
  __cronStarted?: boolean;
  __cronRunning?: boolean;
};

/** Provider yang menarik media sendiri lewat URL publik. YouTube upload dari disk. */
const NEEDS_PUBLIC_URL = new Set<PlatformKey>(["INSTAGRAM", "FACEBOOK", "TIKTOK"]);

async function uploadToPlatform(
  post: ScheduledPost,
  platform: PlatformKey,
  accounts: Map<string, SocialAccount>,
): Promise<Outcome> {
  const at = () => new Date().toISOString();
  const account = accounts.get(platform);

  if (!account) {
    return {
      platform,
      status: "FAILED",
      message: "Akun platform belum terhubung di workspace ini",
      at: at(),
    };
  }

  try {
    const filePath = path.join(UPLOAD_DIR, post.mediaFileName);
    const fileInfo = await stat(filePath);
    const accessToken = await getValidAccessToken(account);

    const mediaUrl = NEEDS_PUBLIC_URL.has(platform)
      ? absoluteMediaUrl(post.mediaFileName) // melempar ApiError jika belum URL publik
      : "";

    const result = await UPLOADERS[platform]({
      accessToken,
      account: { platformId: account.platformId, accountName: account.accountName },
      title: post.title,
      caption: post.caption,
      mediaType: post.mediaType,
      mediaUrl,
      filePath,
      mimeType: mimeForFile(post.mediaFileName),
      fileSize: fileInfo.size,
    });

    return {
      platform,
      status: "SUCCESS",
      message: result.message,
      externalId: result.externalId,
      at: at(),
    };
  } catch (error) {
    return {
      platform,
      status: "FAILED",
      message: error instanceof Error ? error.message : "Upload gagal tanpa detail",
      at: at(),
    };
  }
}

async function deleteMediaIfUnreferenced(post: ScheduledPost) {
  // Nama file selalu unik per post (timestamp + nonce), jadi tanpa referensi lain
  // file hanya bisa dimiliki post ini. Kalau nanti ada fitur berbagi media,
  // hitung refcount dengan query count mediaFileName yang sama.
  await deleteUpload(post.mediaFileName);
}

export async function executePost(post: ScheduledPost): Promise<string> {
  const targets = parsePlatforms(post.platforms);
  const accountRows = await prisma.socialAccount.findMany({
    where: { workspaceId: post.workspaceId },
  });
  const accounts = new Map(accountRows.map((account) => [account.platform.toUpperCase(), account]));

  // Semua platform target dieksekusi paralel; satu gagal tidak membatalkan yang lain.
  const settled = await Promise.allSettled(
    targets.map((platform) => uploadToPlatform(post, platform, accounts)),
  );

  const outcomes: Outcome[] = settled.map((entry, index) =>
    entry.status === "fulfilled"
      ? entry.value
      : {
          platform: targets[index],
          status: "FAILED",
          message: String(entry.reason),
          at: new Date().toISOString(),
        },
  );

  const status = computeStatus(outcomes);
  const untouched: PlatformLog[] = parseLogs(post.platformLogs).filter(
    (log) => !targets.includes(log.platform as PlatformKey),
  );

  await prisma.scheduledPost.update({
    where: { id: post.id },
    data: { status, platformLogs: JSON.stringify([...untouched, ...outcomes]) },
  });

  if (shouldDeleteMedia(outcomes)) {
    await deleteMediaIfUnreferenced(post);
  }

  return status;
}

/**
 * Mengklaim jadwal yang sudah jatuh tempo lalu mengeksekusinya paralel.
 * `updateMany(... status: "PENDING")` mencegah dua worker memproses post yang sama.
 */
export async function runDuePosts(now = new Date()): Promise<number> {
  if (globalForCron.__cronRunning) return 0;
  globalForCron.__cronRunning = true;

  try {
    const due = await prisma.scheduledPost.findMany({
      where: {
        status: "PENDING",
        scheduledAt: { lte: now },
        workspace: { isActive: true },
      },
      orderBy: { scheduledAt: "asc" },
      take: 20,
    });

    const claimed: ScheduledPost[] = [];
    for (const post of due) {
      const claim = await prisma.scheduledPost.updateMany({
        where: { id: post.id, status: "PENDING" },
        data: { status: "PROCESSING" },
      });
      if (claim.count === 1) claimed.push(post);
    }

    if (claimed.length === 0) return 0;

    const results = await Promise.allSettled(claimed.map((post) => executePost(post)));
    const failed = results.filter((result) => result.status === "rejected").length;
    console.log(
      `[cron] ${claimed.length} jadwal diproses${failed ? `, ${failed} error tak terduga` : ""}`,
    );
    return claimed.length;
  } catch (error) {
    console.error("[cron] gagal memproses antrean", error);
    return 0;
  } finally {
    globalForCron.__cronRunning = false;
  }
}

export function startCronWorker() {
  if (globalForCron.__cronStarted) return;
  globalForCron.__cronStarted = true;

  // Post yang ditinggalkan dalam kondisi PROCESSING karena restart crash bisa
  // macet selamanya. Pulihkan yang sudah lebih tua dari 15 menit menjadi FAILED.
  const staleSince = new Date(Date.now() - 15 * 60 * 1000);
  prisma.scheduledPost
    .updateMany({
      where: { status: "PROCESSING", updatedAt: { lt: staleSince } },
      data: {
        status: "FAILED",
        platformLogs: JSON.stringify([
          {
            platform: "SCHEDULER",
            status: "FAILED",
            message: "Proses terhenti sebelum selesai (server restart). Retry untuk mengulang.",
            at: new Date().toISOString(),
          },
        ]),
      },
    })
    .then(({ count }) => {
      if (count > 0) console.log(`[cron] ${count} jadwal PROCESSING macet dipulihkan jadi FAILED`);
    })
    .catch((error) => console.error("[cron] gagal memulihkan jadwal macet", error));

  cron.schedule("* * * * *", () => {
    void runDuePosts();
  });

  console.log("[cron] worker aktif — memeriksa antrean tiap menit");
}
