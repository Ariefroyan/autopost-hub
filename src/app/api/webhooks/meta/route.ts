import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logEvent } from "@/lib/eventLog";
import { draftReply, sendInboxReply } from "@/lib/replyEngine";
import { getValidAccessToken } from "@/lib/tokenManager";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Webhook Meta (Facebook Page + Instagram):
 * - GET  : verifikasi langganan (hub.challenge) memakai META_VERIFY_TOKEN.
 * - POST : komentar & DM masuk disimpan ke InboxItem. Bila workspace mengaktifkan
 *          autoReply dan mode balas bukan OFF, draft dibuat lalu dikirim; AI yang
 *          ragu akan menandai ESCALATE sehingga tidak ada pesan keluar.
 *
 * Payload mentah diverifikasi dengan X-Hub-Signature-256 memakai app secret,
 * jadi request tanpa signature valid ditolak 401.
 */

function signatureValid(rawBody: string, header: string | null) {
  if (!header?.startsWith("sha256=")) return false;
  const secrets = [process.env.FACEBOOK_APP_SECRET, process.env.INSTAGRAM_APP_SECRET]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value));
  if (secrets.length === 0) return false;

  const received = Buffer.from(header.slice("sha256=".length), "hex");
  return secrets.some((secret) => {
    const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest();
    return received.length === expected.length && timingSafeEqual(received, expected);
  });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge") ?? "";

  const expected = process.env.META_VERIFY_TOKEN?.trim();
  if (!expected) {
    return NextResponse.json({ error: "META_VERIFY_TOKEN belum diset" }, { status: 500 });
  }
  if (mode !== "subscribe" || token !== expected) {
    return NextResponse.json({ error: "Verifikasi webhook gagal" }, { status: 403 });
  }
  return new NextResponse(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
}

type ChangeValue = {
  item?: string;
  verb?: string;
  comment_id?: string;
  post_id?: string;
  message?: string;
  text?: string;
  id?: string;
  media?: { id?: string };
  from?: { id?: string; name?: string; username?: string };
};

type Entry = {
  id?: string;
  changes?: { field?: string; value?: ChangeValue }[];
  messaging?: {
    sender?: { id?: string };
    message?: { mid?: string; text?: string };
  }[];
};

async function postCaption(platform: string, accessToken: string, postId: string) {
  const fields = platform === "INSTAGRAM" ? "caption" : "message";
  try {
    const response = await fetch(
      `https://graph.facebook.com/v23.0/${encodeURIComponent(postId)}?fields=${fields}&access_token=${encodeURIComponent(accessToken)}`,
      { signal: AbortSignal.timeout(8_000) },
    );
    if (!response.ok) return null;
    const data = (await response.json()) as { caption?: string; message?: string };
    const text = data.caption ?? data.message;
    return typeof text === "string" && text.trim() ? text.trim().slice(0, 1_500) : null;
  } catch {
    return null;
  }
}

async function storeItem(args: {
  platform: string;
  entryId: string;
  kind: "COMMENT" | "DM";
  externalId: string;
  parentId?: string | null;
  authorName?: string | null;
  authorRef?: string | null;
  text: string;
}) {
  const account = await prisma.socialAccount.findFirst({
    where: { platform: args.platform, platformId: args.entryId },
    include: { workspace: true },
  });
  if (!account) return null;

  let contextText: string | null = null;
  if (args.kind === "COMMENT" && args.parentId) {
    const token = await getValidAccessToken(account).catch(() => null);
    if (token) contextText = await postCaption(args.platform, token, args.parentId);
  }

  try {
    return await prisma.inboxItem.create({
      data: {
        workspaceId: account.workspaceId,
        accountId: account.id,
        platform: args.platform,
        kind: args.kind,
        externalId: args.externalId,
        parentId: args.parentId ?? null,
        authorName: args.authorName ?? null,
        authorRef: args.authorRef ?? null,
        text: args.text.slice(0, 4_000),
        contextText,
      },
    });
  } catch (error) {
    // Unique (workspaceId, platform, externalId): event yang dikirim ulang Meta diabaikan.
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") return null;
    throw error;
  }
}

async function maybeAutoReply(workspaceId: string, itemId: string) {
  const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  if (!workspace || !workspace.autoReply || workspace.replyMode === "OFF") return;

  try {
    const draft = await draftReply(itemId);
    if (draft.escalated) return;
    await sendInboxReply(itemId);
  } catch (error) {
    await prisma.inboxItem.update({
      where: { id: itemId },
      data: { error: error instanceof Error ? error.message.slice(0, 300) : "auto-reply gagal" },
    });
  }
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  if (!signatureValid(rawBody, request.headers.get("x-hub-signature-256"))) {
    await logEvent("warn", "webhook", "POST webhook ditolak: signature tidak valid", {
      header: Boolean(request.headers.get("x-hub-signature-256")),
    });
    return NextResponse.json({ error: "Signature webhook tidak valid" }, { status: 401 });
  }

  let payload: { object?: string; entry?: Entry[] };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Payload bukan JSON" }, { status: 400 });
  }

  const platform = payload.object === "instagram" ? "INSTAGRAM" : "FACEBOOK";
  const touchedWorkspaces: { workspaceId: string; itemId: string }[] = [];

  for (const entry of payload.entry ?? []) {
    if (!entry.id) continue;

    for (const change of entry.changes ?? []) {
      const value = change.value;
      if (!value) continue;

      // Facebook: field "feed", value.item "comment". Instagram: field "comments".
      const isComment =
        (change.field === "feed" && value.item === "comment") || change.field === "comments";
      if (!isComment) continue;

      const externalId = value.comment_id ?? value.id;
      if (!externalId || (!value.message && !value.text)) continue;

      const item = await storeItem({
        platform,
        entryId: entry.id,
        kind: "COMMENT",
        externalId,
        parentId: value.post_id ?? value.media?.id ?? null,
        authorName: value.from?.name ?? value.from?.username ?? null,
        authorRef: value.from?.id ?? null,
        text: value.message ?? value.text ?? "",
      });
      if (item) {
        touchedWorkspaces.push({ workspaceId: item.workspaceId, itemId: item.id });
        await logEvent("info", "webhook", `${platform} komentar masuk`, {
          itemId: item.id,
          externalId,
          author: value.from?.name ?? value.from?.username ?? null,
        });
      }
    }

    for (const message of entry.messaging ?? []) {
      const text = message.message?.text;
      const mid = message.message?.mid;
      const senderId = message.sender?.id;
      if (!text || !mid || !senderId) continue;
      // Pesan yang dikirim halaman sendiri ikut masuk; abaikan agar tidak membalas diri sendiri.
      if (senderId === entry.id) continue;

      const item = await storeItem({
        platform,
        entryId: entry.id,
        kind: "DM",
        externalId: mid,
        authorRef: senderId,
        text,
      });
      if (item) {
        touchedWorkspaces.push({ workspaceId: item.workspaceId, itemId: item.id });
        await logEvent("info", "webhook", `${platform} DM masuk`, {
          itemId: item.id,
          externalId: mid,
        });
      }
    }
  }

  for (const touched of touchedWorkspaces) {
    await maybeAutoReply(touched.workspaceId, touched.itemId);
  }

  // Meta mengharapkan 200 cepat; kegagalan internal tidak boleh membuat pengiriman ulang berulang.
  return NextResponse.json({ received: touchedWorkspaces.length });
}
