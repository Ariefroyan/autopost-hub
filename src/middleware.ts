import { NextResponse, type NextRequest } from "next/server";
import crypto from "node:crypto";
import { SESSION_COOKIE_CANDIDATES } from "@/lib/sessionCookie";

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function sessionKey(): Buffer {
  const secret = process.env.ENCRYPTION_KEY;
  if (!secret) throw new Error("ENCRYPTION_KEY belum diset");
  return crypto.createHash("sha256").update(`session:${secret}`).digest();
}

function sign(body: string) {
  return crypto.createHmac("sha256", sessionKey()).update(body).digest("base64url");
}

/** Buat sesi login tahan 7 hari. Dipanggil dari /api/login. */
export function createSessionToken(): string {
  const payload = { exp: Date.now() + SESSION_TTL_MS };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function isSessionValid(token: string | undefined): boolean {
  if (!token) return false;
  const [body, signature] = token.split(".");
  if (!body || !signature) return false;

  const expected = sign(body);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as {
      exp?: number;
    };
    return typeof payload.exp === "number" && payload.exp > Date.now();
  } catch {
    return false;
  }
}

/**
 * Gerbang autentikasi sederhana.
 * - ADMIN_PASSWORD kosong → mode development: semua lolos (log peringatan).
 * - ADMIN_PASSWORD terisi → semua kecuali endpoint publik butuh cookie sesi.
 */
let warnedOpen = false;

export function middleware(request: NextRequest) {
  const password = process.env.ADMIN_PASSWORD;

  if (!password) {
    if (process.env.NODE_ENV === "production" && !warnedOpen) {
      warnedOpen = true;
      console.warn(
        "[auth] ADMIN_PASSWORD belum diset — SERVER TERBUKA TANPA LOGIN. Set di .env sebelum produksi.",
      );
    }
    return NextResponse.next();
  }

  for (const name of SESSION_COOKIE_CANDIDATES) {
    if (isSessionValid(request.cookies.get(name)?.value)) return NextResponse.next();
  }

  const url = request.nextUrl;
  if (url.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Sesi tidak valid. Login dahulu." }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/login", url));
}

export const config = {
  runtime: "nodejs",
  matcher: [
    // Berkas statis (logo, ikon, manifest) tidak boleh kena gerbang login:
    // kalau tidak, <img src="/logo.png"> dan favicon menerima redirect 307.
    // privacy & data-deletion wajib publik tanpa redirect: Meta menolak URL
    // Kebijakan Privasi / Penghapusan Data yang 404 atau diarahkan ke /login.
    "/((?!_next/static|_next/image|api/auth|api/integration|api/uploads|api/login|api/webhooks|login|privacy|data-deletion|terms|.*\\.(?:png|ico|svg|jpg|jpeg|webp|gif|txt|xml|json|webmanifest|js|css|woff2?)$).*)",
  ],
};
