/**
 * Impor token Facebook secara manual — jalur cadangan bila OAuth tidak bisa
 * diselesaikan (mis. redirect URI belum terdaftar di Meta App).
 *
 * Menerima dua jenis token:
 *   - USER token (dari Graph API Explorer): otomatis mengambil Page token dari
 *     /me/accounts, lalu memilih Page sesuai --page (id atau nama).
 *   - PAGE token: langsung dipakai.
 *
 * Pemakaian:
 *   node --env-file=.env scripts/link-facebook-page.mjs \
 *     --workspace <id|nama> --token <TOKEN> [--page <id|nama>] [--dry-run]
 */
import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const GRAPH = "https://graph.facebook.com/v23.0";

function encryptToken(plainText) {
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw) throw new Error("ENCRYPTION_KEY belum diset (jalankan dengan --env-file=.env)");
  const key = /^[0-9a-f]{64}$/i.test(raw) ? Buffer.from(raw, "hex") : Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("ENCRYPTION_KEY harus 32 byte");
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map((b) => b.toString("base64url")).join(".");
}

const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? undefined : args[i + 1];
};

async function graph(path, params = {}, method = "GET") {
  const url = new URL(`${GRAPH}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { method });
  const json = await res.json();
  if (!res.ok || json.error) {
    throw new Error(`Graph ${path}: ${json.error?.message ?? res.statusText} (code ${json.error?.code ?? res.status})`);
  }
  return json;
}

async function main() {
  const token = arg("token");
  const workspaceRef = arg("workspace");
  const pageRef = arg("page");
  if (!token || !workspaceRef) {
    console.error("Wajib: --workspace <id|nama> --token <TOKEN> [--page <id|nama>] [--dry-run]");
    return 2;
  }

  let dbg = await graph("debug_token", { input_token: token, access_token: token });
  let type = dbg.data?.type ?? "UNKNOWN";
  const scopes = dbg.data?.scopes ?? [];
  console.log(`Tipe token: ${type} · berlaku s/d: ${dbg.data?.expires_at ? new Date(dbg.data.expires_at * 1000).toISOString() : "tidak kedaluwarsa"}`);
  console.log(`Scope: ${scopes.length ? scopes.join(",") : "(tidak terbaca)"}`);

  // User token dari Graph Explorer hanya ~1 jam. Tukar ke long-lived (60 hari)
  // supaya Page token turunannya tidak ikut mati saat token asli kedaluwarsa.
  let userTokenLong = token;
  if (type === "USER") {
    const extended = await graph("oauth/access_token", {
      grant_type: "fb_exchange_token",
      client_id: process.env.FACEBOOK_APP_ID,
      client_secret: process.env.FACEBOOK_APP_SECRET,
      fb_exchange_token: token,
    }).catch((e) => ({ error: e.message }));
    if (extended.access_token) {
      userTokenLong = extended.access_token;
      dbg = await graph("debug_token", { input_token: userTokenLong, access_token: userTokenLong });
      console.log(`Ditukar ke long-lived · berlaku s/d: ${dbg.data?.expires_at ? new Date(dbg.data.expires_at * 1000).toISOString() : "tidak kedaluwarsa"}`);
    } else {
      console.log(`Long-lived exchange gagal (${extended.error}) — memakai token asli`);
    }
  }

  let pageToken = token;
  let pageId;
  let pageName;

  if (type === "USER") {
    const { data = [] } = await graph("me/accounts", { fields: "id,name,access_token", access_token: userTokenLong });
    if (data.length === 0) throw new Error("Token user ini tidak mengelola Page apa pun");

    const wanted = pageRef
      ? data.find((p) => p.id === pageRef || p.name.toLowerCase() === pageRef.toLowerCase())
      : data.length === 1
        ? data[0]
        : undefined;

    if (!wanted) {
      console.log("Page yang tersedia:");
      for (const p of data) console.log(`  ${p.id}  ${p.name}`);
      throw new Error(`Pilih satu dengan --page <id|nama> (ada ${data.length} Page)`);
    }
    pageId = wanted.id;
    pageName = wanted.name;
    pageToken = wanted.access_token;
    console.log(`Page dipilih: ${pageName} (${pageId})`);
  } else {
    const me = await graph("me", { fields: "id,name", access_token: token });
    pageId = me.id;
    pageName = me.name;
    console.log(`Page dari token: ${pageName} (${pageId})`);
  }

  const prisma = new PrismaClient();
  try {
    const workspace = await prisma.workspace.findFirst({
      where: { OR: [{ id: workspaceRef }, { name: workspaceRef }] },
    });
    if (!workspace) {
      console.error(`Workspace tidak ditemukan: ${workspaceRef}`);
      return 3;
    }

    const existing = await prisma.socialAccount.findFirst({
      where: { workspaceId: workspace.id, platform: "FACEBOOK", platformId: pageId },
    });
    console.log(`Workspace: ${workspace.name} (${workspace.id})`);
    console.log(`${existing ? "Memperbarui" : "Membuat"} akun FACEBOOK platformId=${pageId}`);

    if (args.includes("--dry-run")) {
      console.log("--dry-run: tidak ada perubahan disimpan.");
      return 0;
    }

    const data = {
      accountName: pageName,
      platformId: pageId,
      accessToken: encryptToken(pageToken),
      refreshToken: type === "USER" ? encryptToken(userTokenLong) : undefined,
      expiresAt: null,
    };

    const saved = existing
      ? await prisma.socialAccount.update({ where: { id: existing.id }, data })
      : await prisma.socialAccount.create({
          data: { workspaceId: workspace.id, platform: "FACEBOOK", ...data },
        });
    console.log(`Tersimpan: id=${saved.id} nama=${saved.accountName} platformId=${saved.platformId}`);
    console.log(`Jumlah akun di workspace: ${await prisma.socialAccount.count({ where: { workspaceId: workspace.id } })}`);

    const sub = await graph(
      `${pageId}/subscribed_apps`,
      { subscribed_fields: "feed,messages", access_token: pageToken },
      "POST",
    ).catch((e) => ({ error: e.message }));
    console.log(`Langganan webhook Page: ${sub.success ? "ok" : `gagal — ${sub.error}`}`);
    return 0;
  } finally {
    await prisma.$disconnect();
  }
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((err) => {
    console.error(`GAGAL: ${err.message}`);
    process.exitCode = 1;
  });
