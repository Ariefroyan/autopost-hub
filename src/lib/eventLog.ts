import { prisma } from "@/lib/prisma";

export type LogLevel = "info" | "warn" | "error";
export type LogCategory = "oauth" | "webhook" | "worker" | "reply" | "account";

/**
 * Catat kejadian ke tabel EventLog supaya bisa dibaca dari UI tanpa masuk SSH.
 * Tidak pernah melempar: kegagalan logging tidak boleh menggagalkan operasi utama.
 */
export async function logEvent(
  level: LogLevel,
  category: LogCategory,
  message: string,
  meta?: Record<string, unknown>,
) {
  try {
    await prisma.eventLog.create({
      data: {
        level,
        category,
        message: message.slice(0, 500),
        meta: meta ? JSON.stringify(meta).slice(0, 4000) : null,
      },
    });
  } catch (error) {
    console.error("[eventLog]", error instanceof Error ? error.message : error);
  }
}

/** Buang log lebih tua dari N hari; dipanggil dari cron worker sekali sejam. */
export async function pruneEventLogs(days = 14) {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  try {
    await prisma.eventLog.deleteMany({ where: { createdAt: { lt: cutoff } } });
  } catch (error) {
    console.error("[eventLog:prune]", error instanceof Error ? error.message : error);
  }
}
