import { stat } from "node:fs/promises";
import path from "node:path";
import cron from "node-cron";
import type { ScheduledPost, SocialAccount } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { logEvent, pruneEventLogs } from "@/lib/eventLog";
import { getValidAccessToken } from "@/lib/tokenManager";
import { parseLogs, parsePlatforms, type PlatformKey, type PlatformLog } from "@/lib/platforms";
import { UPLOADERS } from "@/lib/platforms/registry";
import { UPLOAD_DIR, absoluteMediaUrl, deleteUpload, mimeForFile } from "@/lib/uploads";
import { computeStatus, shouldDeleteMedia } from "@/lib/workerRules";

type Outcome = PlatformLog & { status: "SUCCESS" | "FAILED" };

type Target = {
  platform: PlatformKey | "UNKNOWN";
  account: SocialAccount | null;
  accountId: string | null;
  accountName: string | null;
};

const globalForCron = globalThis as typeof globalThis & {
  __cronStarted?: boolean;
  __cronRunning?: boolean;
};

/** Provider yang menarik media sendiri lewat URL publik. YouTube upload dari disk. */
const NEEDS_PUBLIC_URL = new Set(["INSTAGRAM", "FACEBOOK", "TIKTOK"]);

function parseAccountIds(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((v) => String(v).trim()).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function label(account: SocialAccount) {
  return account.accountName ?? account.platformId ?? account.platform;
}

/**
 * Target eksekusi sebuah post:
 * - targetAccountIds terisi → akun-akun itu (akun yang sudah dihapus dilaporkan gagal);
 * - kosong → semua akun workspace pada platform ringkasan post (perilaku lama);
 * - tidak ada akun sama sekali → satu target tanpa akun per platform agar log
 *   tetap menjelaskan sebabnya.
 */
export async function resolveTargets(post: ScheduledPost): Promise<Target[]> {
  const ids = parseAccountIds(post.targetAccountIds);

  if (ids.length > 0) {
    const rows = await prisma.socialAccount.findMany({
      where: { workspaceId: post.workspaceId, id: { in: ids } },
    });
    const byId = new Map(rows.map((row) => [row.id, row]));
    return ids.map((id) => {
      const account = byId.get(id) ?? null;
      return {
        platform: account ? (account.platform.toUpperCase() as PlatformKey) : "UNKNOWN",
        account,
        accountId: id,
        accountName: account ? label(account) : null,
      };
    });
  }

  const platforms = parsePlatforms(post.platforms);
  const rows = await prisma.socialAccount.findMany({
    where: { workspaceId: post.workspaceId, platform: { in: platforms } },
  });
  if (rows.length === 0) {
    return platforms.map((platform) => ({
      platform,
      account: null,
      accountId: null,
      accountName: null,
    }));
  }
  return rows.map((account) => ({
    platform: account.platform.toUpperCase() as PlatformKey,
    account,
    accountId: account.id,
    accountName: label(account),
  }));
}

async function uploadToTarget(post: ScheduledPost, target: Target): Promise<Outcome> {
  const at = () => new Date().toISOString();
  const base = {
    accountId: target.accountId,
    accountName: target.accountName,
    platform: target.platform,
    at: at(),
  };
  const { account } = target;

  if (!account) {
    return {
      ...base,
      status: "FAILED",
      message: target.accountId
        ? "Akun target sudah dihapus dari workspace. Pilih akun lain di Compose."
        : "Akun platform belum terhubung di workspace ini",
    };
  }

  try {
    const platform = target.platform as PlatformKey;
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

    return { ...base, status: "SUCCESS", message: result.message, externalId: result.externalId };
  } catch (error) {
    return {
      ...base,
      status: "FAILED",
      message: error instanceof Error ? error.message : "Upload gagal tanpa detail",
    };
  }
}

async function deleteMediaIfUnreferenced(post: ScheduledPost) {
  // Nama file selalu unik per post (timestamp + nonce), jadi tanpa referensi lain
  // file hanya bisa dimiliki post ini. Kalau nanti ada fitur berbagi media,
  // hitung refcount dengan query count mediaFileName yang sama.
  await deleteUpload(post.mediaFileName);
}

/** Kunci log: satu entri per akun; log lama tanpa accountId memakai platform. */
function logKey(log: PlatformLog) {
  return log.accountId ?? `platform:${log.platform.toUpperCase()}`;
}

export async function executePost(post: ScheduledPost): Promise<string> {
  const targets = await resolveTargets(post);
  // Semua akun target dieksekusi paralel; satu gagal tidak membatalkan yang lain.
  const settled = await Promise.allSettled(targets.map((target) => uploadToTarget(post, target)));

  const outcomes: Outcome[] = settled.map((entry, index) => {
    if (entry.status === "fulfilled") return entry.value;
    const target = targets[index];
    return {
      accountId: target.accountId,
      accountName: target.accountName,
      platform: target.platform,
      status: "FAILED",
      message: entry.reason instanceof Error ? entry.reason.message : String(entry.reason),
      at: new Date().toISOString(),
    };
  });

  const status = computeStatus(outcomes);
  const touched = new Set(outcomes.map(logKey));
  const untouched = parseLogs(post.platformLogs).filter((log) => !touched.has(logKey(log)));

  // Ringkasan platform dilepas dari akun yang sudah dihapus (platform UNKNOWN).
  const summary = [
    ...new Set(
      outcomes
        .map((outcome) => String(outcome.platform).toUpperCase())
        .filter((platform) => platform !== "UNKNOWN"),
    ),
  ];

  await prisma.scheduledPost.update({
    where: { id: post.id },
    data: {
      status,
      platforms: summary.length > 0 ? summary.join(",") : post.platforms,
      platformLogs: JSON.stringify([...untouched, ...outcomes]),
    },
  });

  if (shouldDeleteMedia(outcomes)) {
    await deleteMediaIfUnreferenced(post);
  }

  await logEvent(
    status === "COMPLETED" ? "info" : "error",
    "worker",
    `Jadwal "${post.title}" selesai dengan status ${status}`,
    { postId: post.id, status, targets: outcomes.map((o) => `${o.platform}:${o.status}`) },
  );

  return status;
}

let lastLogPrune = 0;

/** Pemangkasan log maksimal sekali sejam, tanpa job tambahan. */
async function pruneEventLogsOnce() {
  if (Date.now() - lastLogPrune < 60 * 60 * 1000) return;
  lastLogPrune = Date.now();
  await pruneEventLogs();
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

    await pruneEventLogsOnce();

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
