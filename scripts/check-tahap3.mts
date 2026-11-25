import assert from "node:assert/strict";
import { computeStatus, shouldDeleteMedia } from "../src/lib/workerRules.ts";
import { ensureShortsTag } from "../src/lib/shorts.ts";
import { createState, verifyState } from "../src/lib/oauthState.ts";

const ok = { status: "SUCCESS" };
const bad = { status: "FAILED" };

assert.equal(computeStatus([ok, ok]), "COMPLETED");
assert.equal(computeStatus([ok, bad]), "PARTIAL_FAILED");
assert.equal(computeStatus([bad, bad]), "FAILED");
assert.equal(computeStatus([]), "FAILED", "tanpa target dianggap gagal, bukan sukses");

assert.equal(shouldDeleteMedia([ok, ok]), true, "file dihapus hanya jika semua sukses");
assert.equal(shouldDeleteMedia([ok, bad]), false, "file dipertahankan untuk retry");
assert.equal(shouldDeleteMedia([]), false);

assert.equal(ensureShortsTag("Promo Kopi", 100), "Promo Kopi #Shorts");
assert.equal(ensureShortsTag("Promo #shorts", 100), "Promo #shorts", "tidak boleh dobel tag");
assert.equal(ensureShortsTag("Sudah ada #Shorts di sini", 100), "Sudah ada #Shorts di sini");

const long = ensureShortsTag("x".repeat(100), 100);
assert.ok(long.length <= 100, "judul YouTube maksimal 100 karakter");
assert.ok(long.endsWith("#Shorts"), "tag tetap disisipkan meski judul panjang");

/* OAuth state: penjaga CSRF */
const WS = "ws-test-123";
const state = createState(WS, "INSTAGRAM");
assert.ok(verifyState(state), "state valid harus diterima");
assert.equal(verifyState(state)?.workspaceId, WS);
assert.equal(verifyState(state)?.platform, "INSTAGRAM");

const [body, signature] = state.split(".");
assert.equal(verifyState(`${body}x.${signature}`), null, "body diubah harus ditolak");
assert.equal(
  verifyState(`${body}.${signature.slice(0, -1)}${signature.endsWith("A") ? "B" : "A"}`),
  null,
  "tanda tangan diubah harus ditolak",
);

assert.equal(verifyState(createState(WS, "FACEBOOK"))?.platform, "FACEBOOK", "state FACEBOOK valid");
assert.equal(verifyState("garbage"), null, "state tak dikenal harus ditolak");
assert.equal(verifyState(""), null);
assert.equal(verifyState(`${body}.`), null, "tanpa tanda tangan harus ditolak");

console.log("worker/shorts/oauth self-check OK");
