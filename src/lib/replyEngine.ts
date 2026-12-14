import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/apiError";
import { decryptToken } from "@/lib/crypto";
import { logEvent } from "@/lib/eventLog";
import { chatComplete, type ChatMessage } from "@/lib/ai";
import { sendReply } from "@/lib/replyAdapters";

/**
 * Mesin balas: template → AI → eskalasi staf.
 *
 * Aturan anti-halusinasi dijaga di prompt (AI hanya boleh memakai konteks yang
 * tersimpan) DAN di kode: balasan yang memuat penanda [[ESCALATE]] tidak pernah
 * dikirim, item dipindahkan ke status ESCALATED agar dijawab manusia.
 */

const ESCALATE = "[[ESCALATE]]";
const MAX_REPLY_CHARS = 600;

export const DEFAULT_TEMPLATE =
  "Halo {nama}, terima kasih sudah menghubungi {workspace}. Pesanmu sudah kami terima dan akan ditindaklanjuti.";

/** Inbox item beserta workspace (dan provider AI-nya) + akun pemilik token. */
export type InboxWithRelations = Prisma.InboxItemGetPayload<{
  include: { workspace: { include: { aiProvider: true } }; account: true };
}>;

function loadInboxItem(id: string): Promise<InboxWithRelations | null> {
  return prisma.inboxItem.findUnique({
    where: { id },
    include: { workspace: { include: { aiProvider: true } }, account: true },
  });
}

export function renderTemplate(template: string, values: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match,
  );
}

function buildSystemPrompt(item: InboxWithRelations) {
  const workspace = item.workspace;
  return [
    `Kamu admin media sosial untuk "${workspace.name}".`,
    `Tulis SATU balasan untuk ${item.kind === "DM" ? "pesan langsung (DM)" : "komentar"} di ${item.platform}, maksimal 280 karakter.`,
    "",
    "ATURAN KERAS:",
    "1. Pakai HANYA fakta dari KONTEKS dan PESAN yang diberikan. Jangan menambah harga, jadwal, alamat, promo, kebijakan, atau janji apa pun yang tidak tertulis di sana.",
    "2. Jika pertanyaan butuh informasi yang tidak ada di konteks, atau menyangkut keluhan berat, refund, legal, data pribadi, atau tuduhan — balas TEPAT dengan teks: " + ESCALATE,
    "3. Jangan mengarang nama produk, nomor telepon, tautan, atau tanggal.",
    "4. Bahasa Indonesia, sopan dan manusiawi, tanpa hashtag, maksimal satu emoji.",
    "5. Jangan menyebut dirimu AI atau bot.",
    workspace.replyInstructions?.trim()
      ? `INSTRUKSI KHUSUS KANTOR INI:\n${workspace.replyInstructions.trim()}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function buildUserPrompt(item: InboxWithRelations) {
  return [
    `PLATFORM: ${item.platform}`,
    `JENIS: ${item.kind}`,
    item.authorName ? `NAMA PENGIRIM: ${item.authorName}` : "NAMA PENGIRIM: (tidak diketahui)",
    "",
    "KONTEKS (caption/isi posting atau pesan sebelumnya, satu-satunya sumber fakta):",
    item.contextText?.trim() || "(tidak ada konteks tambahan)",
    "",
    "PESAN YANG HARUS DIBALAS:",
    item.text,
  ].join("\n");
}

/** Buat draft balasan (template atau AI) lalu simpan ke inbox. Tidak mengirim apa pun. */
export async function draftReply(id: string) {
  const item = await loadInboxItem(id);
  if (!item) throw new ApiError(404, "Item inbox tidak ditemukan");
  if (item.status === "SENT") throw new ApiError(400, "Item ini sudah dibalas");

  const workspace = item.workspace;

  if (workspace.replyMode === "OFF") {
    throw new ApiError(400, "Mode balas workspace ini OFF. Ubah ke TEMPLATE atau AI di Pengaturan.");
  }

  if (workspace.replyMode === "AI") {
    const provider = workspace.aiProvider;
    if (!provider || !provider.isActive) {
      throw new ApiError(400, "Provider AI belum dipilih atau nonaktif. Set di halaman Pengaturan.");
    }

    const messages: ChatMessage[] = [{ role: "user", content: buildUserPrompt(item) }];
    const raw = await chatComplete(
      {
        kind: provider.kind,
        baseUrl: provider.baseUrl,
        apiKey: decryptToken(provider.apiKey),
        model: provider.model,
        temperature: provider.temperature,
      },
      buildSystemPrompt(item),
      messages,
    );

    if (raw.includes(ESCALATE)) {
      const updated = await prisma.inboxItem.update({
        where: { id },
        data: {
          status: "ESCALATED",
          draftReply: null,
          assignedTo: workspace.replyStaff ?? "staf",
          modelUsed: `${provider.label} · ${provider.model}`,
          error: "AI menilai perlu dijawab staf (informasi tidak ada di konteks).",
        },
      });
      return { item: updated, escalated: true as const };
    }

    const text = raw.slice(0, MAX_REPLY_CHARS).trim();
    const updated = await prisma.inboxItem.update({
      where: { id },
      data: {
        status: "DRAFTED",
        draftReply: text,
        modelUsed: `${provider.label} · ${provider.model}`,
        error: null,
      },
    });
    return { item: updated, escalated: false as const };
  }

  // Mode TEMPLATE: isi placeholder dari data yang benar-benar ada, tanpa mengarang.
  const text = renderTemplate(
    workspace.replyTemplate?.trim() || DEFAULT_TEMPLATE,
    {
      nama: item.authorName ?? "kak",
      platform: item.platform,
      workspace: workspace.name,
      pesan: item.text.slice(0, 120),
    },
  ).slice(0, MAX_REPLY_CHARS);

  const updated = await prisma.inboxItem.update({
    where: { id },
    data: { status: "DRAFTED", draftReply: text, modelUsed: "template", error: null },
  });
  return { item: updated, escalated: false as const };
}

/** Kirim balasan yang sudah ada (atau teks yang diedit staf) ke platform. */
export async function sendInboxReply(id: string, textOverride?: string) {
  const item = await loadInboxItem(id);
  if (!item) throw new ApiError(404, "Item inbox tidak ditemukan");

  const text = (textOverride ?? item.draftReply ?? "").trim();
  if (!text) throw new ApiError(400, "Balasan masih kosong. Buat draft dulu atau ketik manual.");
  if (!item.account) {
    throw new ApiError(400, "Akun platform untuk item ini sudah tidak terhubung. Eskalasi ke staf.");
  }

  try {
    const replyExternalId = await sendReply(item, item.account, text);
    await logEvent("info", "reply", `Balasan terkirim (${item.platform})`, {
      itemId: item.id,
      accountId: item.account.id,
      replyExternalId,
    });
    return prisma.inboxItem.update({
      where: { id },
      data: {
        status: "SENT",
        sentReply: text,
        replyExternalId,
        error: null,
      },
    });
  } catch (error) {
    const message = error instanceof ApiError ? error.message : "Gagal mengirim balasan";
    await logEvent("error", "reply", `Gagal mengirim balasan (${item.platform}): ${message}`, {
      itemId: item.id,
      accountId: item.account.id,
    });
    await prisma.inboxItem.update({
      where: { id },
      data: { status: "FAILED", error: message },
    });
    throw error instanceof ApiError ? error : new ApiError(502, message);
  }
}

/** Pindahkan item ke staf (dipakai saat AI ragu atau platform tidak mendukung balasan otomatis). */
export async function escalateInboxItem(id: string, assignedTo?: string) {
  const item = await loadInboxItem(id);
  if (!item) throw new ApiError(404, "Item inbox tidak ditemukan");
  const updated = await prisma.inboxItem.update({
    where: { id },
    data: {
      status: "ESCALATED",
      assignedTo: assignedTo?.trim() || item.workspace.replyStaff || "staf",
    },
  });
  await logEvent("warn", "reply", `Item dieskalasi ke ${updated.assignedTo ?? "staf"}`, {
    itemId: id,
    platform: item.platform,
  });
  return updated;
}
