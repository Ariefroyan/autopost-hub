/**
 * Smoke test pra-deploy. Jalankan terhadap server yang SUDAH hidup:
 *
 *   $env:ADMIN_PASSWORD="uji-admin-123"; npm start -- -p 3100
 *   node scripts/smoke-test.cjs
 *
 * ENV opsional: SMOKE_BASE (default http://localhost:3100),
 *               SMOKE_PASSWORD (default uji-admin-123).
 * Script membersihkan sendiri data uji yang dibuatnya.
 */
const fs = require("node:fs");
const path = require("node:path");
const { PrismaClient } = require("@prisma/client");

const BASE = process.env.SMOKE_BASE ?? "http://localhost:3100";
const PASSWORD = process.env.SMOKE_PASSWORD || process.env.ADMIN_PASSWORD || "uji-admin-123";
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");
const prisma = new PrismaClient();

let passed = 0;
let createdWorkspaceId = null;
const failures = [];

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  ok   ${name}`);
  } else {
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

const cookieOf = (response) => (response.headers.get("set-cookie") ?? "").split(";")[0] || "";
const json = async (response) => response.json().catch(() => ({}));

function tempMedia(name, source = "demo-photo.jpg") {
  fs.copyFileSync(path.join(UPLOAD_DIR, source), path.join(UPLOAD_DIR, name));
  return name;
}

function publishForm({ platforms, title, scheduledAt, media, mime }) {
  const form = new FormData();
  form.append("title", title);
  form.append("caption", "smoke test caption");
  form.append("platforms", JSON.stringify(platforms));
  if (scheduledAt) form.append("scheduledAt", scheduledAt);
  form.append("file", new Blob([fs.readFileSync(path.join(UPLOAD_DIR, media))], { type: mime }), media);
  return form;
}

(async () => {
  console.log(`\nSmoke test → ${BASE}\n`);

  const seed = await prisma.workspace.findFirst({ orderBy: { createdAt: "asc" } });
  if (!seed) throw new Error("Tidak ada workspace seed. Jalankan npm run db:seed.");

  console.log("[1] Gerbang login");
  const homeAnon = await fetch(`${BASE}/`, { redirect: "manual" });
  check(
    "halaman tanpa sesi diarahkan ke /login",
    homeAnon.status === 307 && (homeAnon.headers.get("location") ?? "").includes("/login"),
    `${homeAnon.status} ${homeAnon.headers.get("location")}`,
  );
  check("API internal tanpa sesi 401", (await fetch(`${BASE}/api/workspaces`)).status === 401);
  check(
    "integration tanpa sesi tetap 200",
    (
      await fetch(`${BASE}/api/integration/verify`, {
        headers: { Authorization: `Bearer ${seed.apiToken}` },
      })
    ).status === 200,
  );
  check("media publik tanpa sesi 200", (await fetch(`${BASE}/api/uploads/demo-photo.jpg`)).status === 200);
  check("login page publik 200", (await fetch(`${BASE}/login`)).status === 200);
  check(
    "password salah ditolak",
    (
      await fetch(`${BASE}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "pasti-salah" }),
      })
    ).status === 401,
  );

  const login = await fetch(`${BASE}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: PASSWORD }),
  });
  const cookie = cookieOf(login);
  check("login benar dapat cookie sesi", login.status === 200 && cookie.startsWith("autopost_session="));

  console.log("[2] Halaman dengan sesi");
  for (const route of ["/", "/compose", "/workspaces", `/workspaces/${seed.id}/connections`]) {
    const response = await fetch(`${BASE}${route}`, { headers: { cookie } });
    const html = await response.text();
    check(`${route} 200`, response.status === 200, String(response.status));
    check(`${route} render app shell`, html.includes("AutoPost"), "markup tidak memuat AutoPost");
  }

  console.log("[3] Serve media + HTTP Range");
  const videoPath = path.join(UPLOAD_DIR, "demo-reels.mp4");
  const videoSize = fs.statSync(videoPath).size;
  const full = await fetch(`${BASE}/api/uploads/demo-reels.mp4`);
  const fullBody = Buffer.from(await full.arrayBuffer());
  check("video penuh 200 utuh", full.status === 200 && fullBody.length === videoSize, `${full.status} ${fullBody.length}/${videoSize}`);
  check("mendukung Range", full.headers.get("accept-ranges") === "bytes");
  const partial = await fetch(`${BASE}/api/uploads/demo-reels.mp4`, { headers: { Range: "bytes=0-99" } });
  const partialBody = Buffer.from(await partial.arrayBuffer());
  check("Range 0-99 → 206", partial.status === 206, String(partial.status));
  check("Range 0-99 → 100 byte", partialBody.length === 100, String(partialBody.length));
  check(
    "Content-Range benar",
    partial.headers.get("content-range") === `bytes 0-99/${videoSize}`,
    partial.headers.get("content-range") ?? "kosong",
  );
  const beyond = await fetch(`${BASE}/api/uploads/demo-reels.mp4`, {
    headers: { Range: `bytes=${videoSize + 10}-${videoSize + 20}` },
  });
  check("Range di luar file → 416", beyond.status === 416, String(beyond.status));

  // Klien putus di tengah transfer tidak boleh mematikan server.
  const aborter = new AbortController();
  const abortedRequest = fetch(`${BASE}/api/uploads/demo-reels.mp4`, { signal: aborter.signal })
    .then(async (response) => {
      const reader = response.body.getReader();
      await reader.read();
      return reader;
    })
    .catch(() => null);
  const reader = await abortedRequest;
  aborter.abort();
  await reader?.cancel().catch(() => {});
  await new Promise((resolve) => setTimeout(resolve, 800));
  check("server tetap hidup setelah request dibatalkan", (await fetch(`${BASE}/api/uploads/demo-photo.jpg`)).status === 200);

  console.log("[4] CRUD workspace");
  const created = await fetch(`${BASE}/api/workspaces`, {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify({ name: `Smoke ${Date.now()}`, description: "sementara" }),
  });
  const workspace = (await json(created)).workspace;
  createdWorkspaceId = workspace?.id ?? null;
  check("buat workspace 201", created.status === 201 && Boolean(workspace?.id), String(created.status));
  check("token format upl_", typeof workspace.apiToken === "string" && workspace.apiToken.startsWith("upl_"));

  const off = await fetch(`${BASE}/api/workspaces/${workspace.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify({ action: "toggle", isActive: false }),
  });
  check("toggle nonaktif", (await json(off)).workspace?.isActive === false);
  await fetch(`${BASE}/api/workspaces/${workspace.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify({ action: "toggle", isActive: true }),
  });

  const regen = await fetch(`${BASE}/api/workspaces/${workspace.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify({ action: "regenerate" }),
  });
  const newToken = (await json(regen)).workspace?.apiToken;
  check("regenerate ganti token", newToken && newToken !== workspace.apiToken);
  check(
    "token lama langsung mati",
    (
      await fetch(`${BASE}/api/integration/verify`, {
        headers: { Authorization: `Bearer ${workspace.apiToken}` },
      })
    ).status === 401,
  );
  check(
    "token baru valid",
    (
      await fetch(`${BASE}/api/integration/verify`, {
        headers: { Authorization: `Bearer ${newToken}` },
      })
    ).status === 200,
  );
  check(
    "bearer ngawur ditolak",
    (await fetch(`${BASE}/api/integration/verify`, { headers: { Authorization: "Bearer upl_palsu" } })).status === 401,
  );

  console.log("[5] Publish terjadwal + isolasi workspace");
  const futureMedia = tempMedia("smoke-future.mp4", "demo-reels.mp4");
  const future = await fetch(`${BASE}/api/integration/publish`, {
    method: "POST",
    headers: { Authorization: `Bearer ${newToken}` },
    body: publishForm({
      platforms: ["YOUTUBE"],
      title: "Smoke terjadwal",
      scheduledAt: new Date(Date.now() + 3600_000).toISOString(),
      media: futureMedia,
      mime: "video/mp4",
    }),
  });
  const futureBody = await json(future);
  if (!futureBody.jobId) throw new Error(`publish terjadwal gagal: ${JSON.stringify(futureBody)}`);
  check("publish terjadwal 201", future.status === 201, String(future.status));
  check("status awal PENDING", futureBody.status === "PENDING", futureBody.status);
  check(
    "publicMediaUrl dikembalikan",
    typeof futureBody.publicMediaUrl === "string" && futureBody.publicMediaUrl.includes("/api/uploads/"),
    String(futureBody.publicMediaUrl),
  );

  const job = await fetch(`${BASE}/api/integration/jobs/${futureBody.jobId}`, {
    headers: { Authorization: `Bearer ${newToken}` },
  });
  const jobBody = await json(job);
  check("agent baca job sendiri 200", job.status === 200, String(job.status));
  check("job memuat platform target", JSON.stringify(jobBody.platforms) === '["YOUTUBE"]', JSON.stringify(jobBody.platforms));
  check("job memuat mediaFileName", typeof jobBody.mediaFileName === "string", String(jobBody.mediaFileName));
  check(
    "job tidak membocorkan jobId workspace lain",
    typeof jobBody.workspaceId === "string" && jobBody.workspaceId === workspace.id,
    String(jobBody.workspaceId),
  );
  const futureMediaFile = jobBody.mediaFileName;

  const otherWorkspace = await prisma.workspace.findFirst({ where: { id: { not: seed.id } } });
  check(
    "workspace lain lihat job → 404",
    (
      await fetch(`${BASE}/api/integration/jobs/${futureBody.jobId}`, {
        headers: { Authorization: `Bearer ${otherWorkspace.apiToken}` },
      })
    ).status === 404,
  );

  console.log("[6] Batalkan jadwal");
  const cancel = await fetch(`${BASE}/api/posts/${futureBody.jobId}`, { method: "DELETE", headers: { cookie } });
  check("cancel PENDING 200", cancel.status === 200, String(cancel.status));
  check("row hilang", (await prisma.scheduledPost.findUnique({ where: { id: futureBody.jobId } })) === null);
  check("media ikut terhapus", !fs.existsSync(path.join(UPLOAD_DIR, futureMediaFile)), futureMediaFile);
  check(
    "job yang batal → 404",
    (
      await fetch(`${BASE}/api/integration/jobs/${futureBody.jobId}`, {
        headers: { Authorization: `Bearer ${newToken}` },
      })
    ).status === 404,
  );

  console.log("[7] Guard kombinasi platform");
  const beforeGuard = new Set(fs.readdirSync(UPLOAD_DIR));
  const imageForYoutube = await fetch(`${BASE}/api/integration/publish`, {
    method: "POST",
    headers: { Authorization: `Bearer ${newToken}` },
    body: publishForm({
      platforms: ["YOUTUBE"],
      title: "Smoke youtube gambar",
      scheduledAt: new Date(Date.now() + 3600_000).toISOString(),
      media: tempMedia("smoke-yt.jpg"),
      mime: "image/jpeg",
    }),
  });
  check(
    "gambar + YouTube ditolak 400",
    imageForYoutube.status === 400,
    String(imageForYoutube.status),
  );
  const newFiles = fs.readdirSync(UPLOAD_DIR).filter(
    (file) => !beforeGuard.has(file) && !file.startsWith("smoke-"),
  );
  check("media sisa guard ikut dibersihkan", newFiles.length === 0, newFiles.join(", "));
  check(
    "tidak ada baris jadwal dari request yang ditolak",
    (await prisma.scheduledPost.count({ where: { title: "Smoke youtube gambar" } })) === 0,
  );

  console.log("[8] Eksekusi worker (tanpa akun platform terhubung)");
  const runMedia = tempMedia("smoke-run.mp4", "demo-reels.mp4");
  const immediate = await fetch(`${BASE}/api/integration/publish`, {
    method: "POST",
    headers: { Authorization: `Bearer ${newToken}` },
    body: publishForm({
      platforms: ["YOUTUBE"],
      title: "Smoke langsung",
      media: runMedia,
      mime: "video/mp4",
    }),
  });
  const immediateBody = await json(immediate);
  check("publish langsung 201", immediate.status === 201, JSON.stringify(immediateBody));

  const deadline = Date.now() + 100_000;
  let executed = null;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 5_000));
    executed = await prisma.scheduledPost.findUnique({ where: { id: immediateBody.jobId } });
    if (executed && executed.status !== "PENDING" && executed.status !== "PROCESSING") break;
  }
  check("worker mengeksekusi job", executed?.status === "FAILED", String(executed?.status));
  check(
    "log menyebut akun belum terhubung",
    (executed?.platformLogs ?? "").includes("belum terhubung"),
    executed?.platformLogs ?? "kosong",
  );
  check("media gagal dipertahankan untuk retry", fs.existsSync(path.join(UPLOAD_DIR, runMedia)));

  console.log("[9] Retry job gagal");
  const retry = await fetch(`${BASE}/api/posts/${immediateBody.jobId}/retry`, {
    method: "POST",
    headers: { cookie },
  });
  const retried = await prisma.scheduledPost.findUnique({ where: { id: immediateBody.jobId } });
  check("retry 200 dan status kembali PENDING", retry.status === 200 && retried.status === "PENDING", `${retry.status} ${retried.status}`);

  console.log("[10] Bersih-bersih");
  const testPosts = await prisma.scheduledPost.findMany({
    where: {
      OR: [{ workspaceId: workspace.id }, { mediaFileName: { startsWith: "smoke-" } }],
    },
    select: { mediaFileName: true },
  });
  await prisma.scheduledPost.deleteMany({ where: { workspaceId: workspace.id } });
  await prisma.scheduledPost.deleteMany({ where: { mediaFileName: { startsWith: "smoke-" } } });
  await prisma.workspace.delete({ where: { id: workspace.id } });
  for (const { mediaFileName } of testPosts) {
    fs.rmSync(path.join(UPLOAD_DIR, mediaFileName), { force: true });
  }
  for (const file of fs.readdirSync(UPLOAD_DIR)) {
    if (file.startsWith("smoke-")) fs.rmSync(path.join(UPLOAD_DIR, file), { force: true });
  }
  check("data uji bersih", (await prisma.scheduledPost.count()) === 0);
  check("workspace uji terhapus", (await prisma.workspace.findUnique({ where: { id: workspace.id } })) === null);
  check(
    "media uji tidak tertinggal",
    fs.readdirSync(UPLOAD_DIR).every((file) => file.startsWith("demo-")),
    fs.readdirSync(UPLOAD_DIR).join(", "),
  );

  console.log(`\n${failures.length === 0 ? "SEMUA LOLOS" : "ADA YANG GAGAL"}: ${passed} lolos, ${failures.length} gagal`);
  for (const failure of failures) console.log(`  - ${failure}`);
  await prisma.$disconnect();
  process.exit(failures.length === 0 ? 0 : 1);
})().catch(async (error) => {
  console.error("\nSmoke test error:", error);
  if (createdWorkspaceId) {
    await prisma.scheduledPost.deleteMany({ where: { workspaceId: createdWorkspaceId } }).catch(() => {});
    await prisma.workspace.delete({ where: { id: createdWorkspaceId } }).catch(() => {});
  }
  await prisma.$disconnect();
  process.exit(1);
});
