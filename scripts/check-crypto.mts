import assert from "node:assert/strict";
import { decryptToken, encryptToken, generateApiToken } from "../src/lib/crypto.ts";

const plain = "ig_access_token_rahasia_123";
const encrypted = encryptToken(plain);

assert.notEqual(encrypted, plain, "ciphertext harus berbeda dari plaintext");
assert.equal(encrypted.split(".").length, 3, "format iv.tag.ciphertext");
assert.equal(decryptToken(encrypted), plain, "roundtrip harus mengembalikan plaintext");

const parts = encrypted.split(".");
parts[2] = Buffer.from("tampered").toString("base64url");
assert.throws(() => decryptToken(parts.join(".")), /authenticate|unable|bad decrypt/i);

const token = generateApiToken("Kantor 1 — Utama");
assert.match(token, /^upl_live_[a-z0-9]+_[0-9a-f]{24}$/);
assert.notEqual(token, generateApiToken("Kantor 1 — Utama"), "setiap token harus unik");

console.log("crypto self-check OK");
