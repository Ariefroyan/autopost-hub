#!/usr/bin/env node
/**
 * Backup SQLite yang konsisten tanpa menghentikan aplikasi.
 *
 * VACUUM INTO membuat salinan utuh dalam satu transaksi baca, jadi aman
 * dijalankan saat cron worker dan request lain sedang menulis.
 *
 * Pemakaian:  node scripts/backup-db.mjs [jumlah_disimpan]
 * Jadwal:     systemd timer harian di VM (autopost-db-backup.timer)
 */
import { mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { PrismaClient } from "@prisma/client";

const KEEP = Number(process.argv[2] ?? 14);
const url = process.env.DATABASE_URL ?? "file:./dev.db";
const raw = url.replace(/^file:/, "");
// Prisma menafsirkan path relatif terhadap folder schema (prisma/), bukan cwd.
const dbPath = raw.startsWith("/") || /^[A-Za-z]:/.test(raw) ? raw : resolve("prisma", raw);

if (!statSync(dbPath, { throwIfNoEntry: false })) {
  console.error(`[backup] database tidak ditemukan: ${dbPath}`);
  process.exit(1);
}

const backupDir = join(dirname(dbPath), "..", "backups");
mkdirSync(backupDir, { recursive: true });

const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..+/, "");
const target = join(backupDir, `autopost-${stamp}.db`);

const prisma = new PrismaClient();
try {
  // VACUUM INTO tidak menerima parameter binding; kutip tunggal di-escape ganda.
  const literal = target.replace(/'/g, "''");
  await prisma.$executeRawUnsafe(`VACUUM INTO '${literal}'`);
} finally {
  await prisma.$disconnect();
}

// Verifikasi hasil backup, bukan sekadar menganggap file ada.
const check = new PrismaClient({ datasourceUrl: `file:${target}` });
let result = "unknown";
try {
  const rows = await check.$queryRawUnsafe("PRAGMA integrity_check");
  result = Object.values(rows?.[0] ?? {})[0] ?? "unknown";
} finally {
  await check.$disconnect();
}

if (result !== "ok") {
  console.error(`[backup] integrity_check gagal: ${result}`);
  process.exit(1);
}

const size = (statSync(target).size / 1024).toFixed(0);
console.log(`[backup] ${target} (${size} KB) integrity=ok`);

const files = readdirSync(backupDir)
  .filter((name) => name.startsWith("autopost-") && name.endsWith(".db"))
  .sort()
  .reverse();

for (const stale of files.slice(KEEP)) {
  rmSync(join(backupDir, stale), { force: true });
  console.log(`[backup] hapus ${stale}`);
}
